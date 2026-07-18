import { eq } from "drizzle-orm";
import type { Db } from "../auth/seed";
import { notifications, orders } from "../db/orders";
import { getSmsProvider } from "../sms/registry";
import { formatBdt } from "@/lib/money";

/**
 * Telling the customer what is happening to their order.
 *
 * ── This must never break an order ─────────────────────────────────────────
 * An OTP that fails to send MUST surface — the customer is standing there
 * waiting for it. A *notification* that fails to send must NOT: the order is
 * already placed, the money is already taken, the parcel is already shipped.
 * Failing the transition because an SMS gateway hiccuped would turn a cosmetic
 * problem into a business one. So every function here swallows its errors and
 * records them instead. `notifyOrder` never throws.
 *
 * ── And it must never text the same thing twice ────────────────────────────
 * A unique index on (order_id, event) means a retried or re-run transition can
 * insert the row only once. We claim the row FIRST and send afterwards, so a
 * concurrent second attempt loses the insert and sends nothing.
 *
 * ── Cost ───────────────────────────────────────────────────────────────────
 * Every message is real money. Only four moments are worth paying for: we have
 * your order, we've confirmed it, it's on its way, it's cancelled. Nobody needs
 * an SMS to say their order is "being packed".
 */

export type OrderNotificationEvent =
  | "order_received"
  | "order_confirmed"
  | "order_shipped"
  | "order_cancelled";

interface OrderForSms {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  totalMinor: number;
  codAmountMinor: number;
  paymentStatus: string;
  paymentTiming: string;
}

/** Kept to one SMS segment where possible — each segment is charged separately. */
function buildMessage(
  event: OrderNotificationEvent,
  order: OrderForSms,
): string | null {
  const no = order.orderNumber;
  const prepaidAndPaid =
    order.paymentTiming === "prepaid" && order.paymentStatus === "paid";

  switch (event) {
    case "order_received":
      return prepaidAndPaid
        ? `Payment received for order ${no} (${formatBdt(order.totalMinor)}). We will call to confirm delivery. Tareq & Co`
        : `We have your order ${no} (${formatBdt(order.totalMinor)}, cash on delivery). We will call shortly to confirm. Tareq & Co`;

    case "order_confirmed":
      return `Order ${no} is confirmed and being prepared. We will let you know when it ships. Tareq & Co`;

    case "order_shipped":
      // The cash figure is the single most useful thing we can tell a COD
      // customer — they need it ready at the door.
      return order.codAmountMinor > 0
        ? `Order ${no} is on its way. Please keep ${formatBdt(order.codAmountMinor)} ready for the courier. Tareq & Co`
        : `Order ${no} is on its way. Nothing to pay on delivery. Tareq & Co`;

    case "order_cancelled":
      return `Order ${no} has been cancelled. If this is unexpected, please contact us. Tareq & Co`;

    default:
      return null;
  }
}

/**
 * Send one notification about an order, and record it.
 *
 * Never throws. Returns true only if a message was actually handed to the
 * gateway and accepted.
 */
export async function notifyOrder(
  db: Db,
  orderId: string,
  event: OrderNotificationEvent,
  now: Date = new Date(),
): Promise<boolean> {
  try {
    const [order] = await db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        customerName: orders.customerName,
        customerPhone: orders.customerPhone,
        totalMinor: orders.totalMinor,
        codAmountMinor: orders.codAmountMinor,
        paymentStatus: orders.paymentStatus,
        paymentTiming: orders.paymentTiming,
      })
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);

    if (!order) return false;

    const body = buildMessage(event, order as OrderForSms);
    if (!body) return false;

    // Claim the (order, event) slot BEFORE sending. If a concurrent caller
    // already claimed it, the unique index rejects this insert and we send
    // nothing — the customer is not texted twice.
    const claimed = await db
      .insert(notifications)
      .values({
        orderId,
        channel: "sms",
        event,
        recipient: order.customerPhone,
        body,
        status: "sent", // provisional; corrected below if the gateway refuses
        createdAt: now,
      })
      .onConflictDoNothing({
        target: [notifications.orderId, notifications.event],
      })
      .returning({ id: notifications.id });

    const row = claimed[0];
    if (!row) return false; // already notified about this event

    try {
      const result = await getSmsProvider().send(order.customerPhone, body);
      await db
        .update(notifications)
        .set({ status: "sent", providerRef: result.providerRef })
        .where(eq(notifications.id, row.id));
      return true;
    } catch (err) {
      // The order stands. Record the failure so support can see it and resend.
      await db
        .update(notifications)
        .set({
          status: "failed",
          error: err instanceof Error ? err.message.slice(0, 300) : "unknown",
        })
        .where(eq(notifications.id, row.id));
      return false;
    }
  } catch {
    // Even a database problem here must not take an order down with it.
    return false;
  }
}
