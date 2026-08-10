import { eq } from "drizzle-orm";
import type { Db } from "../auth/seed";
import { notifications, orders } from "../db/orders";
import { getSmsProvider } from "../sms/registry";
import { getEmailProvider } from "../email/registry";
import { buildOrderEmail } from "./order-email";
import type { OrderNotificationEvent } from "./events";
import { formatBdt } from "@/lib/money";

/**
 * Telling the customer what is happening to their order — over SMS and, when
 * they gave us an address, email as well.
 *
 * ── This must never break an order ─────────────────────────────────────────
 * An OTP that fails to send MUST surface — the customer is standing there
 * waiting for it. A *notification* that fails to send must NOT: the order is
 * already placed, the money is already taken, the parcel is already shipped.
 * Failing the transition because a gateway hiccuped would turn a cosmetic
 * problem into a business one. So every function here swallows its errors and
 * records them instead. `notifyOrder` never throws.
 *
 * ── And it must never say the same thing twice ─────────────────────────────
 * A unique index on (order_id, event, channel) means a retried or re-run
 * transition can insert the row only once PER CHANNEL. We claim the row FIRST
 * and send afterwards, so a concurrent second attempt loses the insert and
 * sends nothing. SMS and email are separate channels, so one event legitimately
 * produces one of each — but never two of either.
 *
 * ── Cost ───────────────────────────────────────────────────────────────────
 * Every SMS is real money. Only four moments are worth paying for: we have your
 * order, we've confirmed it, it's on its way, it's cancelled. Email is ~free, so
 * it rides the same four events rather than inventing chatty new ones.
 */

export type { OrderNotificationEvent } from "./events";

interface OrderRow {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  totalMinor: number;
  codAmountMinor: number;
  paymentStatus: string;
  paymentTiming: string;
}

/** The SMS body, kept to one segment where possible — each is charged. */
function buildSmsMessage(
  event: OrderNotificationEvent,
  order: OrderRow,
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
 * Claim one (order, event, channel) slot, send it, and record the outcome.
 * Never throws. Returns true only if a message was actually accepted by the
 * gateway. Shared by every channel so the claim-first-send-after guarantee is
 * written exactly once.
 */
async function dispatch(
  db: Db,
  params: {
    orderId: string;
    event: OrderNotificationEvent;
    channel: "sms" | "email";
    recipient: string;
    body: string;
    now: Date;
    send: () => Promise<{ providerRef: string | null }>;
  },
): Promise<boolean> {
  const { orderId, event, channel, recipient, body, now, send } = params;

  // Claim the slot BEFORE sending. If a concurrent caller already claimed this
  // (order, event, channel), the unique index rejects the insert and we send
  // nothing — the customer is not messaged twice on this channel.
  const claimed = await db
    .insert(notifications)
    .values({
      orderId,
      channel,
      event,
      recipient,
      body,
      status: "sent", // provisional; corrected below if the gateway refuses
      createdAt: now,
    })
    .onConflictDoNothing({
      target: [notifications.orderId, notifications.event, notifications.channel],
    })
    .returning({ id: notifications.id });

  const row = claimed[0];
  if (!row) return false; // already messaged about this event on this channel

  try {
    const result = await send();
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
}

/**
 * Send every notification an order warrants for one event, across channels, and
 * record each. Never throws. Returns true if at least one message was accepted.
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
        customerEmail: orders.customerEmail,
        totalMinor: orders.totalMinor,
        codAmountMinor: orders.codAmountMinor,
        paymentStatus: orders.paymentStatus,
        paymentTiming: orders.paymentTiming,
      })
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);

    if (!order) return false;
    const row = order as OrderRow;

    let sent = false;

    // SMS — the phone is always present (it is the customer's identity).
    const smsBody = buildSmsMessage(event, row);
    if (smsBody) {
      const ok = await dispatch(db, {
        orderId,
        event,
        channel: "sms",
        recipient: row.customerPhone,
        body: smsBody,
        now,
        send: () => getSmsProvider().send(row.customerPhone, smsBody),
      });
      sent = sent || ok;
    }

    // Email — only when the customer gave one (it is optional at checkout).
    if (row.customerEmail) {
      const mail = buildOrderEmail(event, row);
      if (mail) {
        const to = row.customerEmail;
        const ok = await dispatch(db, {
          orderId,
          event,
          channel: "email",
          recipient: to,
          body: mail.text, // the audit trail stores the readable version
          now,
          send: () =>
            getEmailProvider().send({
              to,
              subject: mail.subject,
              html: mail.html,
              text: mail.text,
            }),
        });
        sent = sent || ok;
      }
    }

    return sent;
  } catch {
    // Even a database problem here must not take an order down with it.
    return false;
  }
}
