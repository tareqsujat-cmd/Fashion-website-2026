import { desc, eq, inArray } from "drizzle-orm";
import type { Db } from "../auth/seed";
import { orderItems, orders } from "../db/orders";

/**
 * A customer's own order history.
 *
 * Every query here is scoped to a customerId the caller has already
 * authenticated (via requireCustomer). There is no order-number lookup in this
 * file — a customer sees their orders because they own them, never because they
 * can name one.
 *
 * ── On the query count ─────────────────────────────────────────────────────
 * This used to loop the orders and fetch each one's items in turn: an N+1. A
 * customer with 30 orders paid for 31 round trips to Postgres — and every one of
 * them crosses the network to Neon, so the page got measurably slower for
 * exactly the customers who shop the most. Now it is two queries regardless of
 * how many orders there are: the orders, then all their items at once.
 */

export interface CustomerOrderSummary {
  orderNumber: string;
  placedAt: Date;
  fulfillmentStatus: string;
  paymentStatus: string;
  paymentMethod: string;
  totalMinor: number;
  itemCount: number;
  firstItemName: string | null;
  firstItemImage: string | null;
}

export async function listCustomerOrders(
  db: Db,
  customerId: string,
  limit = 50,
): Promise<CustomerOrderSummary[]> {
  const rows = await db
    .select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      placedAt: orders.placedAt,
      fulfillmentStatus: orders.fulfillmentStatus,
      paymentStatus: orders.paymentStatus,
      paymentMethod: orders.paymentMethod,
      totalMinor: orders.totalMinor,
    })
    .from(orders)
    .where(eq(orders.customerId, customerId))
    .orderBy(desc(orders.placedAt))
    .limit(limit);

  if (rows.length === 0) return [];

  // One query for every item across every order on the page.
  const items = await db
    .select({
      orderId: orderItems.orderId,
      name: orderItems.productName,
      image: orderItems.imageUrl,
      quantity: orderItems.quantity,
    })
    .from(orderItems)
    .where(
      inArray(
        orderItems.orderId,
        rows.map((o) => o.id),
      ),
    );

  const byOrder = new Map<string, typeof items>();
  for (const it of items) {
    const list = byOrder.get(it.orderId);
    if (list) list.push(it);
    else byOrder.set(it.orderId, [it]);
  }

  return rows.map((o) => {
    const mine = byOrder.get(o.id) ?? [];
    return {
      orderNumber: o.orderNumber,
      placedAt: o.placedAt,
      fulfillmentStatus: o.fulfillmentStatus,
      paymentStatus: o.paymentStatus,
      paymentMethod: o.paymentMethod,
      totalMinor: o.totalMinor,
      itemCount: mine.reduce((n, i) => n + i.quantity, 0),
      firstItemName: mine[0]?.name ?? null,
      firstItemImage: mine[0]?.image ?? null,
    };
  });
}
