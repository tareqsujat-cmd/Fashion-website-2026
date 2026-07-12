import { desc, eq, sql } from "drizzle-orm";
import type { Db } from "../auth/seed";
import { orderEvents, orderItems, orders } from "../db/orders";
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

export async function listOrders(
  db: Db,
  principal: AdminPrincipal | null,
  opts: { status?: FulfillmentStatus; limit?: number } = {},
): Promise<OrderListRow[]> {
  requirePermission(principal, PERMISSIONS.ORDER_READ);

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
    .where(opts.status ? eq(orders.fulfillmentStatus, opts.status) : undefined)
    // Oldest pending first: an order waiting two days for its confirmation call
    // is the one that matters, not the one placed a minute ago.
    .orderBy(desc(orders.placedAt))
    .limit(Math.min(200, opts.limit ?? 50));

  return rows.map((r) => ({
    ...r,
    fulfillmentStatus: r.fulfillmentStatus as FulfillmentStatus,
    itemCount: Number(r.itemCount),
    highValue: r.totalMinor >= HIGH_VALUE_REVIEW_MINOR,
  }));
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

  return {
    order,
    items,
    events,
    highValue: order.totalMinor >= HIGH_VALUE_REVIEW_MINOR,
  };
}

/** Which permission does each transition require? */
const PERMISSION_FOR: Record<FulfillmentEvent, (typeof PERMISSIONS)[keyof typeof PERMISSIONS]> = {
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
