import { and, eq, isNull, sql } from "drizzle-orm";
import type { Db } from "../auth/seed";
import { inventory } from "../db/catalog";
import { inventoryReservations } from "../db/orders";

/**
 * Stock reservation.
 *
 * ── Why this is a single conditional UPDATE ─────────────────────────────────
 * The naive version is:
 *
 *     const row = await db.select(...)        // available = 1
 *     if (row.available >= qty)               // both requests pass
 *       await db.update(... reserved + qty)   // both write → oversold
 *
 * Two customers clicking "buy" on the last coat at the same moment both read
 * `available = 1`, both pass the check, and both reserve. The check-then-act is a
 * race, and no amount of application care removes it.
 *
 * Instead the condition lives INSIDE the write:
 *
 *     UPDATE inventory SET reserved = reserved + $qty
 *     WHERE variant_id = $id AND on_hand - reserved >= $qty
 *
 * Postgres evaluates and writes atomically. The loser's UPDATE matches zero rows
 * and we know it lost. Belt and braces: the table also carries
 * CHECK (reserved <= on_hand), so even a hand-written query cannot oversell.
 */

/**
 * How long an unconfirmed order may hold stock.
 *
 * The two numbers are deliberately different, because the two situations are:
 *
 *  - PREPAID: the customer is sitting on the gateway's payment page. That session
 *    lasts minutes. If they abandon it, holding the last coat for two days is
 *    absurd — the item goes back on the shelf almost immediately.
 *
 *  - COD: the order is in our confirmation queue waiting for a human to ring the
 *    customer. That is OUR work to do, so the window is generous. But it is not
 *    infinite: one unreachable customer must not hold the last coat hostage.
 */
export const PREPAID_RESERVATION_TTL_MS = 30 * 60 * 1000; // 30 minutes
export const COD_RESERVATION_TTL_MS = 48 * 60 * 60 * 1000; // 48 hours

/** Back-compat alias: the COD window is the default. */
export const RESERVATION_TTL_MS = COD_RESERVATION_TTL_MS;

export class OutOfStockError extends Error {
  readonly variantId: string;
  constructor(variantId: string) {
    super("That item was just taken by another customer.");
    this.name = "OutOfStockError";
    this.variantId = variantId;
  }
}

export interface ReservationRequest {
  variantId: string;
  quantity: number;
}

/**
 * Reserve stock for an order. All-or-nothing: call inside a transaction so a
 * failure on line three does not leave lines one and two reserved.
 */
export async function reserveStock(
  db: Db,
  orderId: string,
  items: ReservationRequest[],
  now: Date = new Date(),
  ttlMs: number = COD_RESERVATION_TTL_MS,
): Promise<void> {
  const expiresAt = new Date(now.getTime() + ttlMs);

  for (const item of items) {
    // The condition is part of the write. This is the whole point.
    const updated = await db
      .update(inventory)
      .set({
        reserved: sql`${inventory.reserved} + ${item.quantity}`,
        updatedAt: now,
      })
      .where(
        and(
          eq(inventory.variantId, item.variantId),
          // Atomically re-checked by Postgres at write time.
          sql`${inventory.onHand} - ${inventory.reserved} >= ${item.quantity}`,
        ),
      )
      .returning({ variantId: inventory.variantId });

    if (updated.length === 0) {
      // Either the variant vanished, or someone else took the last one between
      // pricing and here. Both are "out of stock" from the customer's view.
      throw new OutOfStockError(item.variantId);
    }

    await db.insert(inventoryReservations).values({
      orderId,
      variantId: item.variantId,
      quantity: item.quantity,
      expiresAt,
    });
  }
}

/**
 * Give the stock back — on cancellation, rejection, RTO, or expiry.
 * Idempotent: a reservation already released is skipped, so a double-cancel
 * cannot credit the stock twice.
 */
export async function releaseStock(
  db: Db,
  orderId: string,
  now: Date = new Date(),
): Promise<number> {
  const open = await db
    .select({
      id: inventoryReservations.id,
      variantId: inventoryReservations.variantId,
      quantity: inventoryReservations.quantity,
    })
    .from(inventoryReservations)
    .where(
      and(
        eq(inventoryReservations.orderId, orderId),
        isNull(inventoryReservations.releasedAt),
      ),
    );

  for (const r of open) {
    await db
      .update(inventory)
      .set({
        // greatest(...,0) guards against ever driving `reserved` negative, which
        // the CHECK constraint would reject and which would mean a bug upstream.
        reserved: sql`greatest(${inventory.reserved} - ${r.quantity}, 0)`,
        updatedAt: now,
      })
      .where(eq(inventory.variantId, r.variantId));

    await db
      .update(inventoryReservations)
      .set({ releasedAt: now })
      .where(eq(inventoryReservations.id, r.id));
  }

  return open.length;
}

/**
 * Ship: the goods physically leave. Reserved stock becomes a real decrement of
 * on_hand, and the reservation is closed.
 */
export async function commitStock(
  db: Db,
  orderId: string,
  now: Date = new Date(),
): Promise<number> {
  const open = await db
    .select({
      id: inventoryReservations.id,
      variantId: inventoryReservations.variantId,
      quantity: inventoryReservations.quantity,
    })
    .from(inventoryReservations)
    .where(
      and(
        eq(inventoryReservations.orderId, orderId),
        isNull(inventoryReservations.releasedAt),
      ),
    );

  for (const r of open) {
    await db
      .update(inventory)
      .set({
        onHand: sql`greatest(${inventory.onHand} - ${r.quantity}, 0)`,
        reserved: sql`greatest(${inventory.reserved} - ${r.quantity}, 0)`,
        updatedAt: now,
      })
      .where(eq(inventory.variantId, r.variantId));

    await db
      .update(inventoryReservations)
      .set({ releasedAt: now })
      .where(eq(inventoryReservations.id, r.id));
  }

  return open.length;
}

/**
 * Expiry sweeping lives in ./sweep.ts — NOT here.
 *
 * There was once a `releaseExpired` in this file that freed stock for any
 * expired reservation, whatever state its order was in, and left the order
 * untouched. That is unsafe twice over: it would strip stock from an order an
 * admin had already verified and packed, and an order left in a reserving state
 * with no reservation ships without ever decrementing on_hand. Expiry must
 * cancel the order and free the stock together, and only for orders nobody has
 * confirmed. See sweepExpiredOrders().
 */
