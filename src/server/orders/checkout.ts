import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../auth/seed";
import { orderEvents, orderItems, orders } from "../db/orders";
import { writeAudit } from "../audit/log";
import { CheckoutError, checkoutCartSchema, priceCart } from "./pricing";
import type { CheckoutLine } from "./pricing";
import { reserveStock } from "./inventory-reservation";
import { isPhoneVerified, normalisePhone } from "./phone-otp";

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
    paymentMethod: z.literal("cod"), // bKash / bank transfer land in Phase 3
  })
  .strict();

export type PlaceOrderInput = z.infer<typeof placeOrderSchema>;

export interface PlacedOrder {
  orderId: string;
  orderNumber: string;
  totalMinor: number;
  codAmountMinor: number;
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
  meta: { ip?: string | null; customerId?: string | null } = {},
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

  // ── The phone must be proven before we agree to send anyone a garment. ──
  if (!(await isPhoneVerified(db, phone, 30 * 60 * 1000, now))) {
    throw new OrderError(
      "phone_not_verified",
      "Please verify your phone number before placing the order.",
    );
  }

  // No value ceiling. Any basket may be bought cash-on-delivery, exactly as on
  // any normal shop. Risk is handled by the verified phone and the confirmation
  // call — not by refusing to sell the customer a coat.

  const orderNumber = await nextOrderNumber(db, now);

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
        fulfillmentStatus: "pending_verification",
        paymentStatus: "due",
        paymentMethod: "cod",
        paymentTiming: "postpaid",
        subtotalMinor: cart.subtotalMinor,
        discountMinor: cart.discountMinor,
        shippingMinor: cart.shippingMinor,
        totalMinor: cart.totalMinor,
        codAmountMinor: cart.totalMinor, // nothing paid in advance
        advancePaidMinor: 0,
        couponCode: cart.couponCode,
        shippingAddress: input.address,
        phoneVerified: 1,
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
    await reserveStock(
      tx as unknown as Db,
      orderId,
      cart.lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })),
      now,
    );

    await tx.insert(orderEvents).values({
      orderId,
      actorType: "customer",
      toStatus: "pending_verification",
      note: "Order placed. Awaiting confirmation call.",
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
      paymentMethod: "cod",
      highValue: cart.highValue,
    },
    ip: meta.ip ?? null,
  });

  return {
    orderId: result.orderId,
    orderNumber: result.orderNumber,
    totalMinor: cart.totalMinor,
    codAmountMinor: cart.totalMinor,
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
