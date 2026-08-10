/**
 * The online (prepaid) order lifecycle.
 *
 *   initiate → order created in `awaiting_payment` (stock held) → redirect the
 *   customer to the gateway → the gateway calls us back → settle → the order
 *   either joins the confirmation queue (paid) or is cancelled and its stock
 *   released (failed/abandoned).
 *
 * This module owns the money-moving half. It never imports a gateway directly;
 * it asks the registry for a `PaymentProvider`, which is the fake in tests/local
 * and the real SSLCommerz client only where credentials exist.
 */

import { and, eq } from "drizzle-orm";
import type { Db } from "../auth/seed";
import { orderEvents, orders, payments } from "../db/orders";
import { writeAudit } from "../audit/log";
import { placeOrder, type PlaceOrderInput, type PlacedOrder } from "./checkout";
import { releaseStock } from "./inventory-reservation";
import { nextFulfillment, type FulfillmentStatus } from "./state-machine";
import { getProvider } from "../payments/registry";
import { notifyOrder } from "../notifications/order-notify";
import {
  isPrepaid,
  PaymentError,
  type CallbackResult,
} from "../payments/provider";

export interface InitiatedPayment {
  order: PlacedOrder;
  /** Where to send the browser to actually pay. */
  redirectUrl: string;
  gatewayRef: string;
}

/**
 * Create an online order and begin its charge.
 *
 * The order row is written first (so stock is held the instant we commit to a
 * gateway session), then the provider is asked for a redirect URL. If the
 * provider cannot start — misconfigured, unreachable — the order is rolled
 * straight to cancelled and its stock released, so a failed initiation never
 * leaves a ghost order silently holding the last coat.
 */
export async function initiatePrepaidOrder(
  db: Db,
  input: PlaceOrderInput,
  meta: { ip?: string | null; customerId?: string | null; trustPhone?: boolean } = {},
  now: Date = new Date(),
): Promise<InitiatedPayment> {
  if (input.paymentMethod !== "sslcommerz") {
    throw new PaymentError(
      "not_supported",
      `initiatePrepaidOrder called for "${input.paymentMethod}".`,
    );
  }

  const provider = getProvider(input.paymentMethod);
  if (!isPrepaid(provider)) {
    throw new PaymentError("not_supported", "Resolved provider is not prepaid.");
  }

  // Order + items + reservation, all committed. Opens in `awaiting_payment`.
  const order = await placeOrder(db, input, meta, now);

  // Record the attempt as a `due` payment row before redirecting. payments is
  // append-only; settlement adds the terminal `paid`/`failed` row, never mutates.
  let init;
  try {
    init = await provider.initiate({
      orderNumber: order.orderNumber,
      amountMinor: order.totalMinor,
      customerName: input.name,
      customerPhone: input.phone,
      customerEmail: input.email || null,
    });
  } catch (err) {
    // The gateway would not start. Do not strand the order in awaiting_payment.
    await cancelUnpaid(db, order.orderNumber, "Payment could not be started.", now);
    throw err instanceof PaymentError
      ? err
      : new PaymentError("provider_unavailable", "Failed to start payment.");
  }

  await db.insert(payments).values({
    orderId: order.orderId,
    method: "sslcommerz",
    amountMinor: order.totalMinor,
    status: "due",
    reference: init.gatewayRef,
    createdAt: now,
  });

  return { order, redirectUrl: init.redirectUrl, gatewayRef: init.gatewayRef };
}

export interface SettlementResult {
  orderNumber: string;
  status: FulfillmentStatus;
  outcome: CallbackResult["outcome"];
  /** The order's capability token, so the callback can build the guest link. */
  accessToken: string | null;
  /** True when this exact callback had already been applied — a harmless retry. */
  alreadySettled: boolean;
}

/**
 * Apply a VERIFIED gateway callback to an order.
 *
 * The caller (the callback route) has already used the provider to authenticate
 * and decode the raw callback into a `CallbackResult`; this function trusts that
 * result and moves the order.
 *
 * Idempotent by construction: the state change is a conditional UPDATE that only
 * matches an order still `awaiting_payment`. A gateway that delivers the callback
 * twice (success_url AND the separate IPN, which is normal) processes it once;
 * the second call finds no `awaiting_payment` row and returns the settled state
 * without touching stock or money again.
 */
export async function settlePrepaidOrder(
  db: Db,
  result: CallbackResult,
  now: Date = new Date(),
): Promise<SettlementResult> {
  const orderNumber = result.orderNumber.trim().toUpperCase();
  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.orderNumber, orderNumber))
    .limit(1);

  if (!order) {
    throw new PaymentError("unknown_order", `No order ${orderNumber}.`);
  }

  // Already moved on — a duplicate callback. Report the current state, no-op.
  if (order.fulfillmentStatus !== "awaiting_payment") {
    return {
      orderNumber,
      status: order.fulfillmentStatus as FulfillmentStatus,
      outcome: result.outcome,
      accessToken: order.accessToken,
      alreadySettled: true,
    };
  }

  // Defence in depth: even though the provider already checked the amount, re-check
  // a SUCCESS against our own recorded total before we treat the order as paid.
  if (result.outcome === "succeeded" && result.amountMinor !== order.totalMinor) {
    throw new PaymentError(
      "amount_mismatch",
      `Callback ${result.amountMinor} != order total ${order.totalMinor}.`,
    );
  }

  const paid = result.outcome === "succeeded";
  const event = paid ? "payment_succeeded" : "payment_failed";
  const to = nextFulfillment("awaiting_payment", event); // pending_verification | cancelled

  const won = await db.transaction(async (tx) => {
    // The atomic guard. Only the caller that flips it away from awaiting_payment
    // proceeds; a racing duplicate matches zero rows and bails.
    const moved = await tx
      .update(orders)
      .set({
        fulfillmentStatus: to,
        paymentStatus: paid ? "paid" : "failed",
        advancePaidMinor: paid ? result.amountMinor : 0,
        codAmountMinor: 0, // an online order never collects cash at the door
        updatedAt: now,
      })
      .where(
        and(
          eq(orders.id, order.id),
          eq(orders.fulfillmentStatus, "awaiting_payment"),
        ),
      )
      .returning({ id: orders.id });

    if (moved.length === 0) return false; // lost the race; the winner handled it

    await tx.insert(payments).values({
      orderId: order.id,
      method: "sslcommerz",
      amountMinor: paid ? result.amountMinor : 0,
      status: paid ? "paid" : "failed",
      reference: result.gatewayRef,
      createdAt: now,
    });

    await tx.insert(orderEvents).values({
      orderId: order.id,
      actorType: "system",
      fromStatus: "awaiting_payment",
      toStatus: to,
      note: paid
        ? `Payment received (${result.instrument ?? "online"}). Ref ${result.gatewayRef}.`
        : `Payment ${result.outcome}. Order cancelled, stock released.`,
      createdAt: now,
    });

    // A dead order gives its stock back.
    if (!paid) {
      await releaseStock(tx as unknown as Db, order.id, now);
    }

    return true;
  });

  if (!won) {
    // A concurrent callback beat us between our read and our write. Re-read.
    const [fresh] = await db
      .select({ s: orders.fulfillmentStatus })
      .from(orders)
      .where(eq(orders.id, order.id))
      .limit(1);
    return {
      orderNumber,
      status: (fresh?.s ?? to) as FulfillmentStatus,
      outcome: result.outcome,
      accessToken: order.accessToken,
      alreadySettled: true,
    };
  }

  await writeAudit(db, {
    actorType: "system",
    action: paid ? "order.payment_succeeded" : "order.payment_failed",
    entity: "order",
    entityId: order.id,
    before: { fulfillmentStatus: "awaiting_payment", paymentStatus: "due" },
    after: {
      fulfillmentStatus: to,
      paymentStatus: paid ? "paid" : "failed",
      amountMinor: paid ? result.amountMinor : 0,
      gatewayRef: result.gatewayRef,
      instrument: result.instrument,
    },
  });

  // An online order only really exists once the money clears — so this, not
  // placement, is when the customer is told we have it. A failed payment gets
  // the cancellation notice instead.
  await notifyOrder(db, order.id, paid ? "order_received" : "order_cancelled", now);

  return {
    orderNumber,
    status: to,
    outcome: result.outcome,
    accessToken: order.accessToken,
    alreadySettled: false,
  };
}

/** Roll an unpaid order to cancelled and release its stock. Used when the gateway
 *  never even started. Safe to call only while the order is still awaiting_payment. */
async function cancelUnpaid(
  db: Db,
  orderNumber: string,
  note: string,
  now: Date,
): Promise<void> {
  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.orderNumber, orderNumber.trim().toUpperCase()))
    .limit(1);
  if (!order || order.fulfillmentStatus !== "awaiting_payment") return;

  await db.transaction(async (tx) => {
    const moved = await tx
      .update(orders)
      .set({ fulfillmentStatus: "cancelled", paymentStatus: "failed", updatedAt: now })
      .where(
        and(eq(orders.id, order.id), eq(orders.fulfillmentStatus, "awaiting_payment")),
      )
      .returning({ id: orders.id });
    if (moved.length === 0) return;

    await tx.insert(orderEvents).values({
      orderId: order.id,
      actorType: "system",
      fromStatus: "awaiting_payment",
      toStatus: "cancelled",
      note,
      createdAt: now,
    });
    await releaseStock(tx as unknown as Db, order.id, now);
  });
}
