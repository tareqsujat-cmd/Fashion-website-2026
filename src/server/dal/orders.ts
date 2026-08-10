import { and, desc, eq, ilike, lt, or, sql } from "drizzle-orm";
import type { Db } from "../auth/seed";
import { notifications, orderEvents, orderItems, orders } from "../db/orders";
import { PERMISSIONS, requirePermission } from "../auth/rbac";
import type { AdminPrincipal } from "../auth/rbac";
import { writeAudit } from "../audit/log";
import { commitStock, releaseStock } from "../orders/inventory-reservation";
import { HIGH_VALUE_REVIEW_MINOR } from "../orders/pricing";
import {
  nextFulfillment,
  paymentAfter,
  releasesStock,
} from "../orders/state-machine";
import type { FulfillmentEvent, FulfillmentStatus } from "../orders/state-machine";
import { notifyOrder } from "../notifications/order-notify";
import type { OrderNotificationEvent } from "../notifications/order-notify";

/**
 * Order operations for the admin.
 *
 * Every function begins with requirePermission(). Note the split: reading an
 * order needs ORDER_READ, but approving one needs ORDER_APPROVE and rejecting
 * needs ORDER_REJECT — so Customer Support can look at an order and answer the
 * phone about it, but cannot approve a ৳15,500 parcel for dispatch.
 */

export interface OrderListRow {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  fulfillmentStatus: FulfillmentStatus;
  paymentStatus: string;
  totalMinor: number;
  itemCount: number;
  placedAt: Date;
  highValue: boolean;
}

export interface OrderPage {
  rows: OrderListRow[];
  /** Opaque. Pass back to fetch the next page; null when there are no more. */
  nextCursor: string | null;
}

/**
 * Keyset ("cursor") pagination, not OFFSET.
 *
 * OFFSET 5000 makes Postgres walk and discard five thousand rows to hand back
 * twenty — page 200 is far slower than page 1, and rows shift under the reader
 * when a new order arrives mid-browse. A keyset seeks straight to the position
 * on the (placed_at, id) index and is the same speed on page 1 and page 1000.
 *
 * The tuple includes `id` because placed_at is not unique: two orders placed in
 * the same millisecond would otherwise be an unstable boundary and one of them
 * could be skipped or repeated across pages.
 */
function encodeCursor(placedAt: Date, id: string): string {
  return Buffer.from(`${placedAt.toISOString()}|${id}`).toString("base64url");
}

function decodeCursor(cursor: string): { placedAt: Date; id: string } | null {
  try {
    const [iso, id] = Buffer.from(cursor, "base64url").toString().split("|");
    if (!iso || !id) return null;
    const placedAt = new Date(iso);
    if (Number.isNaN(placedAt.getTime())) return null;
    return { placedAt, id };
  } catch {
    return null; // a malformed cursor is simply the first page, never an error
  }
}

export async function listOrders(
  db: Db,
  principal: AdminPrincipal | null,
  opts: {
    status?: FulfillmentStatus;
    /** Order number, customer name or phone. */
    search?: string;
    limit?: number;
    cursor?: string;
  } = {},
): Promise<OrderPage> {
  requirePermission(principal, PERMISSIONS.ORDER_READ);

  const limit = Math.min(100, Math.max(5, opts.limit ?? 25));
  const cursor = opts.cursor ? decodeCursor(opts.cursor) : null;
  const term = opts.search?.trim();

  const filters = [
    opts.status ? eq(orders.fulfillmentStatus, opts.status) : undefined,
    // Seek past the last row of the previous page. Drizzle operators rather than
    // a raw sql`` fragment: postgres-js cannot bind a Date into a template
    // parameter, which passes under PGlite in tests and then 500s in production.
    cursor
      ? or(
          lt(orders.placedAt, cursor.placedAt),
          and(eq(orders.placedAt, cursor.placedAt), lt(orders.id, cursor.id)),
        )
      : undefined,
    term
      ? or(
          ilike(orders.orderNumber, `%${term}%`),
          ilike(orders.customerName, `%${term}%`),
          ilike(orders.customerPhone, `%${term}%`),
        )
      : undefined,
  ].filter(Boolean);

  // Fetch one more than asked, purely to learn whether another page exists —
  // cheaper than a second COUNT(*) over the whole table.
  const rows = await db
    .select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      customerName: orders.customerName,
      customerPhone: orders.customerPhone,
      fulfillmentStatus: orders.fulfillmentStatus,
      paymentStatus: orders.paymentStatus,
      totalMinor: orders.totalMinor,
      placedAt: orders.placedAt,
      itemCount: sql<number>`(
        select coalesce(sum(${orderItems.quantity}), 0)::int
        from ${orderItems} where ${orderItems.orderId} = ${orders.id}
      )`,
    })
    .from(orders)
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(orders.placedAt), desc(orders.id))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const last = page[page.length - 1];

  return {
    rows: page.map((r) => ({
      ...r,
      fulfillmentStatus: r.fulfillmentStatus as FulfillmentStatus,
      itemCount: Number(r.itemCount),
      highValue: r.totalMinor >= HIGH_VALUE_REVIEW_MINOR,
    })),
    nextCursor: hasMore && last ? encodeCursor(last.placedAt, last.id) : null,
  };
}

export async function getOrderDetail(
  db: Db,
  principal: AdminPrincipal | null,
  orderNumber: string,
) {
  requirePermission(principal, PERMISSIONS.ORDER_READ);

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

  const events = await db
    .select()
    .from(orderEvents)
    .where(eq(orderEvents.orderId, order.id))
    .orderBy(desc(orderEvents.createdAt));

  // What we actually told this customer, and whether it reached them. Support
  // gets asked "nobody told me it shipped" and needs to answer from evidence.
  const messages = await db
    .select()
    .from(notifications)
    .where(eq(notifications.orderId, order.id))
    .orderBy(desc(notifications.createdAt));

  return {
    order,
    items,
    events,
    messages,
    highValue: order.totalMinor >= HIGH_VALUE_REVIEW_MINOR,
  };
}

/** Which permission does each transition require? */
const PERMISSION_FOR: Record<FulfillmentEvent, (typeof PERMISSIONS)[keyof typeof PERMISSIONS]> = {
  // Driven by the payment gateway callback, never a human. They are listed here
  // only so the map stays exhaustive; SYSTEM_EVENTS below bars them from the
  // admin transition path so no logged-in admin can fake a payment result.
  payment_succeeded: PERMISSIONS.ORDER_APPROVE,
  payment_failed: PERMISSIONS.ORDER_APPROVE,
  verify: PERMISSIONS.ORDER_APPROVE,
  reject: PERMISSIONS.ORDER_REJECT,
  cancel: PERMISSIONS.ORDER_CANCEL,
  start_processing: PERMISSIONS.ORDER_FULFIL,
  pack: PERMISSIONS.ORDER_FULFIL,
  ship: PERMISSIONS.ORDER_FULFIL,
  deliver: PERMISSIONS.ORDER_FULFIL,
  complete: PERMISSIONS.ORDER_FULFIL,
  refuse: PERMISSIONS.ORDER_FULFIL,
  return: PERMISSIONS.ORDER_REFUND,
};

/** Events the payment system owns. Barred from the admin transition endpoint. */
const SYSTEM_EVENTS = new Set<FulfillmentEvent>(["payment_succeeded", "payment_failed"]);

/**
 * Advance an order.
 *
 * The state machine decides whether the transition is legal; RBAC decides
 * whether THIS person may perform it. Both must agree. Stock is released or
 * committed as a consequence of the new state, never as a separate thing a
 * caller might forget.
 */
export async function transitionOrder(
  db: Db,
  principal: AdminPrincipal | null,
  orderNumber: string,
  event: FulfillmentEvent,
  note?: string,
  now: Date = new Date(),
): Promise<FulfillmentStatus> {
  // A gateway result is not an admin action. Even an admin holding every
  // permission cannot post one through this endpoint — payment outcomes arrive
  // only via the HMAC-verified callback, which calls settlePrepaidOrder instead.
  if (SYSTEM_EVENTS.has(event)) {
    throw new Error(`"${event}" is set by the payment system, not by an admin.`);
  }
  requirePermission(principal, PERMISSION_FOR[event]);

  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.orderNumber, orderNumber.trim().toUpperCase()))
    .limit(1);

  if (!order) throw new Error(`No order ${orderNumber}`);

  const from = order.fulfillmentStatus as FulfillmentStatus;
  // Throws InvalidTransitionError if this is not a legal move — e.g. shipping an
  // order nobody verified.
  const to = nextFulfillment(from, event);

  const payment = paymentAfter(
    order.paymentStatus as never,
    order.paymentTiming as "prepaid" | "postpaid",
    event,
  );

  await db.transaction(async (tx) => {
    await tx
      .update(orders)
      .set({
        fulfillmentStatus: to,
        paymentStatus: payment,
        updatedAt: now,
        ...(event === "verify"
          ? { verifiedAt: now, verifiedBy: principal!.adminUserId }
          : {}),
        ...(note ? { notes: note } : {}),
      })
      .where(eq(orders.id, order.id));

    await tx.insert(orderEvents).values({
      orderId: order.id,
      actorType: "admin",
      actorId: principal!.adminUserId,
      fromStatus: from,
      toStatus: to,
      note: note ?? null,
      createdAt: now,
    });

    // Stock follows from the state, not from a caller remembering to do it.
    if (releasesStock(to)) {
      await releaseStock(tx as unknown as Db, order.id, now);
    } else if (event === "ship") {
      // The goods physically left: reserved becomes a real decrement.
      await commitStock(tx as unknown as Db, order.id, now);
    }
  });

  await writeAudit(db, {
    actorType: "admin",
    actorId: principal!.adminUserId,
    action: `order.${event}`,
    entity: "order",
    entityId: order.id,
    before: { fulfillmentStatus: from, paymentStatus: order.paymentStatus },
    after: { fulfillmentStatus: to, paymentStatus: payment, note },
  });

  // Keep the customer informed. Outside the transaction, and never able to fail
  // the transition — the parcel really has shipped whether or not the SMS lands.
  const NOTIFY: Partial<Record<FulfillmentEvent, OrderNotificationEvent>> = {
    verify: "order_confirmed",
    ship: "order_shipped",
    cancel: "order_cancelled",
    reject: "order_cancelled",
  };
  const notice = NOTIFY[event];
  if (notice) await notifyOrder(db, order.id, notice, now);

  return to;
}

export interface OrderStats {
  pending: number;
  active: number;
  completed: number;
  rejected: number;
  revenueMinor: number;
  pendingValueMinor: number;
}

export async function orderStats(
  db: Db,
  principal: AdminPrincipal | null,
): Promise<OrderStats> {
  requirePermission(principal, PERMISSIONS.ORDER_READ);

  const [row] = await db
    .select({
      pending: sql<number>`count(*) filter (where ${orders.fulfillmentStatus} = 'pending_verification')::int`,
      active: sql<number>`count(*) filter (where ${orders.fulfillmentStatus} in ('verified','processing','packed','shipped'))::int`,
      completed: sql<number>`count(*) filter (where ${orders.fulfillmentStatus} in ('delivered','completed'))::int`,
      rejected: sql<number>`count(*) filter (where ${orders.fulfillmentStatus} in ('rejected','cancelled','rto'))::int`,
      // Revenue is money actually COLLECTED. A placed COD order is not revenue —
      // it is a hope. Counting it as revenue is how businesses fool themselves.
      revenueMinor: sql<number>`coalesce(sum(${orders.totalMinor}) filter (where ${orders.paymentStatus} in ('collected','settled','paid')), 0)::int`,
      pendingValueMinor: sql<number>`coalesce(sum(${orders.totalMinor}) filter (where ${orders.fulfillmentStatus} = 'pending_verification'), 0)::int`,
    })
    .from(orders);

  return {
    pending: Number(row?.pending ?? 0),
    active: Number(row?.active ?? 0),
    completed: Number(row?.completed ?? 0),
    rejected: Number(row?.rejected ?? 0),
    revenueMinor: Number(row?.revenueMinor ?? 0),
    pendingValueMinor: Number(row?.pendingValueMinor ?? 0),
  };
}
