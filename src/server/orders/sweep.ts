import { and, eq, inArray, isNull, lt } from "drizzle-orm";
import type { Db } from "../auth/seed";
import { inventoryReservations, orderEvents, orders } from "../db/orders";
import { writeAudit } from "../audit/log";
import { releaseStock } from "./inventory-reservation";
import { notifyOrder } from "../notifications/order-notify";
import type { FulfillmentStatus } from "./state-machine";

/**
 * Sweep abandoned orders and give their stock back.
 *
 * Without this, a reservation TTL is a lie: the expiry column is written at
 * checkout and then nothing ever acts on it, so an abandoned order holds its
 * stock forever and the last coat becomes permanently unsellable.
 *
 * ── Two rules that matter more than the sweeping ────────────────────────────
 *
 * 1. ONLY UNCONFIRMED ORDERS ARE SWEPT. An order a human has already verified,
 *    picked or packed is a commitment — it must never have its stock pulled out
 *    from under it, no matter what its original expiry said. So the filter is on
 *    STATUS, not merely on the clock. (Releasing stock for a packed order would
 *    also silently corrupt inventory; see rule 2.)
 *
 * 2. EXPIRY CANCELS THE ORDER, it does not merely free the stock. Releasing the
 *    reservation while leaving the order alive in the queue would break the
 *    invariant that a reserving order holds a reservation — and then `ship` would
 *    call commitStock, find nothing to commit, and dispatch a garment WITHOUT
 *    ever decrementing on_hand. The books would drift by one, quietly, forever.
 *    So the order is cancelled in the same transaction that frees its stock.
 */

/** The only states an expiry may act on: nobody has committed to these yet. */
const SWEEPABLE = [
  "awaiting_payment", // online payment never completed
  "pending_verification", // never confirmed by the confirmation call
] as const satisfies readonly FulfillmentStatus[];

export interface SweptOrder {
  orderId: string;
  orderNumber: string;
  from: FulfillmentStatus;
}

export async function sweepExpiredOrders(
  db: Db,
  now: Date = new Date(),
): Promise<SweptOrder[]> {
  // Candidates: orders holding an open reservation that is past its expiry, and
  // which are still in a state nobody has confirmed.
  const candidates = await db
    .selectDistinct({
      orderId: orders.id,
      orderNumber: orders.orderNumber,
      status: orders.fulfillmentStatus,
    })
    .from(inventoryReservations)
    .innerJoin(orders, eq(orders.id, inventoryReservations.orderId))
    .where(
      and(
        isNull(inventoryReservations.releasedAt),
        // lt(), not a raw sql`` fragment: the postgres-js driver cannot bind a
        // Date into a template parameter (it throws ERR_INVALID_ARG_TYPE), even
        // though PGlite accepts it. A raw fragment here passes the tests and
        // then 500s in production.
        lt(inventoryReservations.expiresAt, now),
        inArray(orders.fulfillmentStatus, [...SWEEPABLE]),
      ),
    );

  const swept: SweptOrder[] = [];

  for (const c of candidates) {
    const from = c.status as FulfillmentStatus;

    const done = await db.transaction(async (tx) => {
      // Conditional update: only cancel if the order is STILL unconfirmed. An
      // admin may have verified it a moment ago, or a payment callback may have
      // landed — either way the sweep loses and must not touch it.
      const moved = await tx
        .update(orders)
        .set({
          fulfillmentStatus: "cancelled",
          // Nothing was ever collected on an abandoned order.
          paymentStatus: "failed",
          updatedAt: now,
        })
        .where(
          and(
            eq(orders.id, c.orderId),
            inArray(orders.fulfillmentStatus, [...SWEEPABLE]),
          ),
        )
        .returning({ id: orders.id });

      if (moved.length === 0) return false; // raced; the winner owns it now

      await tx.insert(orderEvents).values({
        orderId: c.orderId,
        actorType: "system",
        fromStatus: from,
        toStatus: "cancelled",
        note:
          from === "awaiting_payment"
            ? "Payment not completed in time. Order expired, stock released."
            : "Not confirmed in time. Order expired, stock released.",
        createdAt: now,
      });

      // Same transaction as the cancel — the order and its stock can never
      // disagree about whether this order is still holding anything.
      await releaseStock(tx as unknown as Db, c.orderId, now);
      return true;
    });

    if (!done) continue;

    await writeAudit(db, {
      actorType: "system",
      action: "order.expired",
      entity: "order",
      entityId: c.orderId,
      before: { fulfillmentStatus: from },
      after: { fulfillmentStatus: "cancelled", paymentStatus: "failed" },
    });

    // Don't let an order die silently. Someone who abandoned a payment page and
    // wandered off should still learn their order is gone, not discover it by a
    // parcel never arriving.
    await notifyOrder(db, c.orderId, "order_cancelled", now);

    swept.push({ orderId: c.orderId, orderNumber: c.orderNumber, from });
  }

  return swept;
}
