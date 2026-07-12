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

/** How long an unverified COD order may hold stock before it is released. */
export const RESERVATION_TTL_MS = 48 * 60 * 60 * 1000; // 48 hours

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
): Promise<void> {
  const expiresAt = new Date(now.getTime() + RESERVATION_TTL_MS);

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
 * Sweep expired reservations. A COD order nobody can reach must eventually give
 * its stock back, or one unreachable customer holds the last coat hostage.
 * Intended to run on a schedule (Vercel Cron).
 */
export async function releaseExpired(
  db: Db,
  now: Date = new Date(),
): Promise<string[]> {
  const expired = await db
    .select({ orderId: inventoryReservations.orderId })
    .from(inventoryReservations)
    .where(
      and(
        isNull(inventoryReservations.releasedAt),
        sql`${inventoryReservations.expiresAt} < ${now}`,
      ),
    );

  const orderIds = [...new Set(expired.map((e) => e.orderId))];
  for (const orderId of orderIds) {
    await releaseStock(db, orderId, now);
  }
  return orderIds;
}
