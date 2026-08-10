import { and, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../auth/seed";
import { orderEvents, orderItems, orders } from "../db/orders";
import { customers } from "../db/schema";
import { writeAudit } from "../audit/log";
import { CheckoutError, checkoutCartSchema, priceCart } from "./pricing";
import type { CheckoutLine } from "./pricing";
import {
  COD_RESERVATION_TTL_MS,
  PREPAID_RESERVATION_TTL_MS,
  reserveStock,
} from "./inventory-reservation";
import { isPhoneVerified, normalisePhone } from "./phone-otp";
import { newOrderAccessToken } from "./access";
import { notifyOrder } from "../notifications/order-notify";
import { checkoutRequiresOtp, UNVERIFIED_PHONE_NOTE } from "@/lib/checkout-config";

/**
 * Place an order.
 *
 * Order of operations matters, and it is not arbitrary:
 *
 *   1. validate the payload (rejecting any client-supplied price outright)
 *   2. REPRICE from the database
 *   3. confirm the phone was OTP-verified
 *   4. inside ONE transaction: create the order, snapshot the items, reserve stock
 *
 * There is deliberately no value ceiling. Any basket may be bought
 * cash-on-delivery, as on any normal shop. Fraud is handled by the verified
 * phone and the human confirmation call — not by refusing to sell a coat.
 *
 * Step 5 is a transaction because a crash between "order created" and "stock
 * reserved" would sell a garment we no longer hold; and a crash the other way
 * would hold stock for an order that does not exist. Neither is acceptable, so
 * both happen or neither does.
 */

export const shippingAddressSchema = z
  .object({
    line1: z.string().trim().min(3).max(200),
    line2: z.string().trim().max(200).optional(),
    area: z.string().trim().min(2).max(100), // thana / upazila
    city: z.string().trim().min(2).max(100), // district
    postcode: z.string().trim().max(20).optional(),
    notes: z.string().trim().max(300).optional(),
  })
  .strict();

export const placeOrderSchema = z
  .object({
    // `.strict()` on the line schema means a payload carrying `price` FAILS to
    // parse. Ignoring it silently would leave the door open for a future caller
    // to start trusting it.
    cart: checkoutCartSchema,
    name: z.string().trim().min(2).max(120),
    phone: z.string().trim().min(6).max(20),
    email: z.email().optional().or(z.literal("")),
    address: shippingAddressSchema,
    couponCode: z.string().trim().max(40).optional(),
    // "cod" is postpaid (money at the door); "sslcommerz" is prepaid online and
    // sends the customer through the gateway before the order joins the queue.
    paymentMethod: z.enum(["cod", "sslcommerz"]),
    /**
     * "Keep me posted" — permission to send marketing, granted here and
     * revocable from any campaign. Optional and defaulting to absent: consent
     * must be an act, so an omitted field can never read as a yes.
     */
    marketingOptIn: z.boolean().optional(),
  })
  .strict();

export type PlaceOrderInput = z.infer<typeof placeOrderSchema>;

export interface PlacedOrder {
  orderId: string;
  orderNumber: string;
  totalMinor: number;
  codAmountMinor: number;
  paymentMethod: "cod" | "sslcommerz";
  paymentTiming: "prepaid" | "postpaid";
  /** Prepaid orders start here and must be paid before joining the queue. */
  fulfillmentStatus: "pending_verification" | "awaiting_payment";
  /** Unguessable token that lets a guest view this order's confirmation page. */
  accessToken: string;
  /** Flagged for closer scrutiny on the confirmation call. Never a block. */
  highValue: boolean;
}

export class OrderError extends Error {
  readonly code: "phone_not_verified" | "invalid_phone";
  constructor(code: OrderError["code"], message: string) {
    super(message);
    this.name = "OrderError";
    this.code = code;
  }
}

/** TC-260712-0001 — quotable over the phone; the uuid is not. */
async function nextOrderNumber(db: Db, now: Date): Promise<string> {
  const y = String(now.getUTCFullYear()).slice(2);
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const prefix = `TC-${y}${m}${d}`;

  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(orders)
    .where(sql`${orders.orderNumber} like ${prefix + "%"}`);

  return `${prefix}-${String((row?.n ?? 0) + 1).padStart(4, "0")}`;
}

export async function placeOrder(
  db: Db,
  input: PlaceOrderInput,
  meta: {
    ip?: string | null;
    customerId?: string | null;
    /**
     * The caller has already proven this phone by other means — specifically, a
     * signed-in customer whose account was itself created by phone-OTP and whose
     * session phone matches this order. Only ever set server-side; never derived
     * from anything the browser sent.
     */
    trustPhone?: boolean;
  } = {},
  now: Date = new Date(),
): Promise<PlacedOrder> {
  const phone = normalisePhone(input.phone);
  if (!phone) {
    throw new OrderError("invalid_phone", "Enter a valid Bangladeshi mobile number.");
  }

  // ── Reprice. Nothing the client sent influences an amount. ──
  const cart = await priceCart(db, input.cart as CheckoutLine[], {
    couponCode: input.couponCode,
  });

  /* ── The phone must be proven before we agree to send anyone a garment. ──
     A logged-in customer (meta.trustPhone) is already proven by their session.

     `checkoutRequiresOtp()` can suspend this while the SMS gateway is not live
     — otherwise the code never arrives, the gate rejects every real customer,
     and the shop cannot take an order at all. The verification does not vanish
     when it is off; it moves to the confirmation call, and the order carries a
     note saying so, so nobody dispatches on an unproven number. */
  const phoneProven =
    meta.trustPhone === true || (await isPhoneVerified(db, phone, 30 * 60 * 1000, now));

  if (!phoneProven && checkoutRequiresOtp()) {
    throw new OrderError(
      "phone_not_verified",
      "Please verify your phone number before placing the order.",
    );
  }

  // No value ceiling. Any basket may be bought cash-on-delivery, exactly as on
  // any normal shop. Risk is handled by the verified phone and the confirmation
  // call — not by refusing to sell the customer a coat.

  const orderNumber = await nextOrderNumber(db, now);
  const accessToken = newOrderAccessToken();

  // Payment method decides the order's OPENING state. COD joins the confirmation
  // queue immediately and owes the full amount at the door. An online order is
  // parked in `awaiting_payment` — stock held — until the gateway callback says
  // the money cleared; only then does it join the same queue.
  const prepaid = input.paymentMethod === "sslcommerz";
  const openingStatus = prepaid ? "awaiting_payment" : "pending_verification";
  const baseNote = prepaid
    ? "Order created. Awaiting online payment."
    : "Order placed. Awaiting confirmation call.";
  /* An unproven phone is the single most important thing the person making the
     confirmation call needs to know, so it goes in the order's own timeline
     rather than being inferred from a global setting that may have changed by
     the time anyone reads it. */
  const openingNote = phoneProven ? baseNote : `${baseNote} ${UNVERIFIED_PHONE_NOTE}`;

  // ── One transaction: order + items + reservation, or nothing at all. ──
  const result = await db.transaction(async (tx) => {
    const inserted = await tx
      .insert(orders)
      .values({
        orderNumber,
        customerId: meta.customerId ?? null,
        customerName: input.name,
        customerPhone: phone,
        customerEmail: input.email || null,
        fulfillmentStatus: openingStatus,
        paymentStatus: "due",
        paymentMethod: input.paymentMethod,
        paymentTiming: prepaid ? "prepaid" : "postpaid",
        subtotalMinor: cart.subtotalMinor,
        discountMinor: cart.discountMinor,
        shippingMinor: cart.shippingMinor,
        totalMinor: cart.totalMinor,
        // Prepaid owes nothing at the door once paid; until then codAmount is
        // moot because the order cannot ship while `awaiting_payment`.
        codAmountMinor: prepaid ? 0 : cart.totalMinor,
        advancePaidMinor: 0, // set when the payment actually clears
        couponCode: cart.couponCode,
        shippingAddress: input.address,
        phoneVerified: 1,
        accessToken,
        placedAt: now,
        updatedAt: now,
        ip: meta.ip ?? null,
      })
      .returning({ id: orders.id });

    const orderId = inserted[0]!.id;

    // Snapshot every line. These never join back to the live catalogue.
    await tx.insert(orderItems).values(
      cart.lines.map((l) => ({
        orderId,
        variantId: l.variantId,
        sku: l.sku,
        productName: l.productName,
        productSlug: l.productSlug,
        size: l.size,
        colorName: l.colorName,
        imageUrl: l.imageUrl,
        unitPriceMinor: l.unitPriceMinor,
        quantity: l.quantity,
        lineTotalMinor: l.lineTotalMinor,
      })),
    );

    // Atomic, condition-inside-the-write. Throws OutOfStockError if someone
    // took the last one between pricing and here — and the transaction unwinds.
    //
    // An online order holds stock only for the length of the payment session; a
    // COD order holds it for the confirmation-call window. Abandoned orders in
    // either state are swept (see ./sweep.ts).
    await reserveStock(
      tx as unknown as Db,
      orderId,
      cart.lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })),
      now,
      prepaid ? PREPAID_RESERVATION_TTL_MS : COD_RESERVATION_TTL_MS,
    );

    await tx.insert(orderEvents).values({
      orderId,
      actorType: "customer",
      toStatus: openingStatus,
      note: openingNote,
      createdAt: now,
    });

    return { orderId, orderNumber };
  });

  await writeAudit(db, {
    actorType: "customer",
    action: "order.placed",
    entity: "order",
    entityId: result.orderId,
    after: {
      orderNumber,
      totalMinor: cart.totalMinor,
      items: cart.lines.length,
      paymentMethod: input.paymentMethod,
      openingStatus,
      highValue: cart.highValue,
    },
    ip: meta.ip ?? null,
  });

  /* Marketing consent, if it was given and there is an account to record it
     against. Outside the transaction, and deliberately unable to fail the
     order: nobody's purchase should collapse because a newsletter flag would
     not save.

     Matched by phone rather than only by `meta.customerId`, so a guest who
     already has an account (phone is the identity here) still has their choice
     recorded on it. A guest with no account at all has no row to mark — their
     consent is simply not captured, which is the safe direction to fail.

     An existing unsubscribe is never overwritten: someone who opted out and
     later ticks a box at checkout has to opt in again through a route that
     clears `unsubscribedAt`, not by a checkbox they may not have noticed. */
  if (input.marketingOptIn === true) {
    try {
      await db
        .update(customers)
        .set({ marketingOptIn: true, marketingOptInAt: now, updatedAt: now })
        .where(and(eq(customers.phone, phone), isNull(customers.unsubscribedAt)));
    } catch {
      /* consent is a nicety; the order is not */
    }
  }

  // Tell the customer we have their order. AFTER the transaction — a network
  // call inside it would hold a database lock open for the length of an SMS.
  // Only for COD: an online order is not really "placed" until it is paid, so
  // its notification is sent by settlePrepaidOrder instead.
  if (!prepaid) {
    await notifyOrder(db, result.orderId, "order_received", now);
  }

  return {
    orderId: result.orderId,
    orderNumber: result.orderNumber,
    totalMinor: cart.totalMinor,
    codAmountMinor: prepaid ? 0 : cart.totalMinor,
    paymentMethod: input.paymentMethod,
    paymentTiming: prepaid ? "prepaid" : "postpaid",
    fulfillmentStatus: openingStatus,
    accessToken,
    highValue: cart.highValue,
  };
}

/** Re-export so callers do not need to know which module threw. */
export { CheckoutError };

/** Look up an order for the confirmation page — by NUMBER, never by uuid guess. */
export async function getOrderByNumber(db: Db, orderNumber: string) {
  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.orderNumber, orderNumber.trim().toUpperCase()))
    .limit(1);

  if (!order) return null;

  const items = await db
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, order.id));

  return { order, items };
}
