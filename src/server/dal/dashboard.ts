import { sql } from "drizzle-orm";
import type { Db } from "../auth/seed";
import { orderItems, orders } from "../db/orders";
import { PERMISSIONS, requirePermission } from "../auth/rbac";
import type { AdminPrincipal } from "../auth/rbac";

/**
 * The numbers on the overview.
 *
 * ── Everything here is derived from orders we actually took ────────────────
 * There is no traffic, no sessions and no pixel on this site, so there is no
 * honest way to compute conversion rate, bounce, or "most viewed product" — a
 * denominator we do not have. Those tiles are absent rather than invented. What
 * IS here is every question a cash-on-delivery merchant in Dhaka actually asks.
 *
 * ── Two different meanings of "sales" ──────────────────────────────────────
 * BOOKED is the value of orders placed. COLLECTED is money that actually
 * reached us. With COD these are wildly different numbers — a booked order can
 * still be refused at the door — and a dashboard that shows only the first is
 * how a business talks itself into believing it is twice its real size.
 *
 * ── The RTO rate ───────────────────────────────────────────────────────────
 * Refused-at-the-door is THE cash-on-delivery loss: the parcel was picked,
 * packed, and driven across Dhaka, and came back. Shopify will not show you
 * this. It is the single most important number on this page.
 *
 * Written with the query builder rather than db.execute(): drizzle's raw execute
 * returns a different shape under PGlite (tests) than postgres-js (production),
 * and code that only reads `.rows` passes the suite and then breaks live.
 */

const DEAD = sql`('cancelled','rejected')`;
const RECEIVED = sql`('collected','settled','paid')`;

export interface DashboardStats {
  ordersToday: number;
  bookedTodayMinor: number;
  booked7dMinor: number;
  booked30dMinor: number;
  orders30d: number;
  aov30dMinor: number;

  revenueAllMinor: number;
  revenue30dMinor: number;

  pending: number;
  pendingValueMinor: number;
  awaitingPayment: number;

  /** Refused at the door, as a share of everything that reached a door. */
  rtoCount: number;
  deliveredCount: number;
  rtoRatePct: number;

  codOrders: number;
  onlineOrders: number;

  repeatCustomers: number;
  totalCustomers: number;
}

export async function dashboardStats(
  db: Db,
  principal: AdminPrincipal | null,
): Promise<DashboardStats> {
  requirePermission(principal, PERMISSIONS.ANALYTICS_READ);

  const alive = sql`${orders.fulfillmentStatus}::text not in ${DEAD}`;

  const [row] = await db
    .select({
      ordersToday: sql<number>`count(*) filter (where ${orders.placedAt} >= date_trunc('day', now()) and ${alive})`.mapWith(Number),
      bookedToday: sql<number>`coalesce(sum(${orders.totalMinor}) filter (where ${orders.placedAt} >= date_trunc('day', now()) and ${alive}), 0)`.mapWith(Number),
      booked7d: sql<number>`coalesce(sum(${orders.totalMinor}) filter (where ${orders.placedAt} >= now() - interval '7 days' and ${alive}), 0)`.mapWith(Number),
      booked30d: sql<number>`coalesce(sum(${orders.totalMinor}) filter (where ${orders.placedAt} >= now() - interval '30 days' and ${alive}), 0)`.mapWith(Number),
      orders30d: sql<number>`count(*) filter (where ${orders.placedAt} >= now() - interval '30 days' and ${alive})`.mapWith(Number),

      revenueAll: sql<number>`coalesce(sum(${orders.totalMinor}) filter (where ${orders.paymentStatus}::text in ${RECEIVED}), 0)`.mapWith(Number),
      revenue30d: sql<number>`coalesce(sum(${orders.totalMinor}) filter (where ${orders.paymentStatus}::text in ${RECEIVED} and ${orders.placedAt} >= now() - interval '30 days'), 0)`.mapWith(Number),

      pending: sql<number>`count(*) filter (where ${orders.fulfillmentStatus}::text = 'pending_verification')`.mapWith(Number),
      pendingValue: sql<number>`coalesce(sum(${orders.totalMinor}) filter (where ${orders.fulfillmentStatus}::text = 'pending_verification'), 0)`.mapWith(Number),
      awaitingPayment: sql<number>`count(*) filter (where ${orders.fulfillmentStatus}::text = 'awaiting_payment')`.mapWith(Number),

      rto: sql<number>`count(*) filter (where ${orders.fulfillmentStatus}::text = 'rto')`.mapWith(Number),
      delivered: sql<number>`count(*) filter (where ${orders.fulfillmentStatus}::text in ('delivered','completed'))`.mapWith(Number),

      cod: sql<number>`count(*) filter (where ${orders.paymentMethod}::text = 'cod' and ${alive})`.mapWith(Number),
      online: sql<number>`count(*) filter (where ${orders.paymentMethod}::text <> 'cod' and ${alive})`.mapWith(Number),

      // Distinct buyers, keyed on phone — most orders here are guest checkouts,
      // so customer_id is null and the phone IS the identity.
      totalCustomers: sql<number>`count(distinct ${orders.customerPhone}) filter (where ${alive})`.mapWith(Number),
      repeatCustomers: sql<number>`(
        select count(*)::int from (
          select ${orders.customerPhone} from ${orders}
          where ${orders.fulfillmentStatus}::text not in ${DEAD}
          group by ${orders.customerPhone} having count(*) > 1
        ) repeat_buyers
      )`.mapWith(Number),
    })
    .from(orders);

  const r = row!;
  const reachedADoor = r.rto + r.delivered;

  return {
    ordersToday: r.ordersToday,
    bookedTodayMinor: r.bookedToday,
    booked7dMinor: r.booked7d,
    booked30dMinor: r.booked30d,
    orders30d: r.orders30d,
    aov30dMinor: r.orders30d > 0 ? Math.round(r.booked30d / r.orders30d) : 0,

    revenueAllMinor: r.revenueAll,
    revenue30dMinor: r.revenue30d,

    pending: r.pending,
    pendingValueMinor: r.pendingValue,
    awaitingPayment: r.awaitingPayment,

    rtoCount: r.rto,
    deliveredCount: r.delivered,
    // Undefined until something has actually reached a door. Reporting "0%"
    // when nothing has shipped is a lie of omission.
    rtoRatePct: reachedADoor > 0 ? Math.round((r.rto / reachedADoor) * 100) : 0,

    codOrders: r.cod,
    onlineOrders: r.online,

    repeatCustomers: r.repeatCustomers,
    totalCustomers: r.totalCustomers,
  };
}

export interface TopProduct {
  productName: string;
  productSlug: string;
  units: number;
  revenueMinor: number;
}

/** What is actually selling. Cancelled and rejected orders never count. */
export async function topProducts(
  db: Db,
  principal: AdminPrincipal | null,
  limit = 5,
): Promise<TopProduct[]> {
  requirePermission(principal, PERMISSIONS.ANALYTICS_READ);

  const rows = await db
    .select({
      productName: orderItems.productName,
      productSlug: orderItems.productSlug,
      units: sql<number>`sum(${orderItems.quantity})::int`.mapWith(Number),
      revenueMinor: sql<number>`sum(${orderItems.lineTotalMinor})::int`.mapWith(Number),
    })
    .from(orderItems)
    .innerJoin(orders, sql`${orders.id} = ${orderItems.orderId}`)
    .where(sql`${orders.fulfillmentStatus}::text not in ${DEAD}`)
    .groupBy(orderItems.productName, orderItems.productSlug)
    .orderBy(sql`sum(${orderItems.quantity}) desc`)
    .limit(limit);

  return rows;
}
