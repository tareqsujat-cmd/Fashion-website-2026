import { formatBdt } from "@/lib/money";
import type { OrderNotificationEvent } from "./events";

/**
 * The email bodies for order notifications.
 *
 * Email is the richer, non-urgent sibling of the SMS in order-notify.ts: it goes
 * out for the same four moments, but only when the customer actually gave an
 * address (it is optional at checkout — "for the receipt"). Where the SMS is
 * squeezed to one paid segment, the email can carry a proper receipt-style
 * layout.
 *
 * Everything is INLINE-styled: email clients strip <style> blocks and have no
 * cascade to speak of. Kept to a single neutral column that renders the same in
 * Gmail, Apple Mail and Outlook. No external images or fonts — nothing to block.
 */

export interface OrderForEmail {
  orderNumber: string;
  customerName: string;
  totalMinor: number;
  codAmountMinor: number;
  paymentStatus: string;
  paymentTiming: string;
}

export interface EmailContent {
  subject: string;
  html: string;
  text: string;
}

const BRAND = "Tareq & Co";
const INK = "#141414";
const MUTED = "#6b6b6b";
const LINE = "#e6e6e6";
const GOLD = "#9c7a3c";

/** A minimal, client-safe HTML shell around the per-event body. */
function shell(opts: {
  heading: string;
  intro: string;
  order: OrderForEmail;
  rows: [string, string][];
  closing: string;
}): string {
  const { heading, intro, order, rows, closing } = opts;
  const detailRows = rows
    .map(
      ([k, v]) => `
        <tr>
          <td style="padding:6px 0;color:${MUTED};font-size:14px;">${k}</td>
          <td style="padding:6px 0;color:${INK};font-size:14px;text-align:right;font-weight:600;">${v}</td>
        </tr>`,
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<body style="margin:0;padding:0;background:#f4f2ee;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2ee;padding:32px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border:1px solid ${LINE};border-radius:14px;overflow:hidden;">
        <tr><td style="padding:28px 32px 8px;">
          <div style="font-family:Georgia,'Times New Roman',serif;font-size:20px;letter-spacing:2px;color:${INK};text-transform:uppercase;">${BRAND}</div>
          <div style="height:2px;width:40px;background:${GOLD};margin-top:10px;"></div>
        </td></tr>
        <tr><td style="padding:20px 32px 4px;">
          <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:400;font-size:24px;line-height:1.25;color:${INK};">${heading}</h1>
          <p style="margin:14px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:${MUTED};">${intro}</p>
        </td></tr>
        <tr><td style="padding:20px 32px 4px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-family:Arial,Helvetica,sans-serif;border-top:1px solid ${LINE};border-bottom:1px solid ${LINE};margin:8px 0;">
            <tr><td style="padding:12px 0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="color:${MUTED};font-size:14px;">Order</td>
                  <td style="color:${INK};font-size:14px;text-align:right;font-weight:600;letter-spacing:1px;">${order.orderNumber}</td>
                </tr>
                ${detailRows}
              </table>
            </td></tr>
          </table>
        </td></tr>
        <tr><td style="padding:8px 32px 28px;">
          <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:${INK};">${closing}</p>
        </td></tr>
        <tr><td style="padding:18px 32px;background:#faf8f4;border-top:1px solid ${LINE};">
          <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:${MUTED};">
            ${BRAND} · Dhaka, Bangladesh<br>
            Questions about this order? Just reply to this email.
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

/** Plain-text fallback — assembled from the same pieces the HTML uses. */
function plain(opts: {
  heading: string;
  intro: string;
  order: OrderForEmail;
  rows: [string, string][];
  closing: string;
}): string {
  const { heading, intro, order, rows, closing } = opts;
  const lines = [
    BRAND.toUpperCase(),
    "",
    heading,
    "",
    intro,
    "",
    `Order: ${order.orderNumber}`,
    ...rows.map(([k, v]) => `${k}: ${v}`),
    "",
    closing,
    "",
    "—",
    `${BRAND} · Dhaka, Bangladesh`,
    "Questions about this order? Just reply to this email.",
  ];
  return lines.join("\n");
}

/**
 * Build the email for one event, or null if this event is not emailed.
 * Returns the same four events the SMS covers, so the two channels stay in step.
 */
export function buildOrderEmail(
  event: OrderNotificationEvent,
  order: OrderForEmail,
): EmailContent | null {
  const no = order.orderNumber;
  const firstName = order.customerName.trim().split(/\s+/)[0] || "there";
  const prepaidAndPaid =
    order.paymentTiming === "prepaid" && order.paymentStatus === "paid";
  const total = formatBdt(order.totalMinor);

  let parts: {
    subject: string;
    heading: string;
    intro: string;
    rows: [string, string][];
    closing: string;
  } | null = null;

  switch (event) {
    case "order_received":
      parts = prepaidAndPaid
        ? {
            subject: `Payment received — order ${no}`,
            heading: "Payment received",
            intro: `Thanks, ${firstName}. We've received your payment and your order is in.`,
            rows: [
              ["Paid", total],
              ["Payment", "Paid online"],
            ],
            closing:
              "We'll call to confirm delivery details, then get it on its way. We'll email you again the moment it ships.",
          }
        : {
            subject: `We've got your order — ${no}`,
            heading: "Order received",
            intro: `Thanks, ${firstName}. Your order is in and we're on it.`,
            rows: [
              ["Total", total],
              ["Payment", "Cash on delivery"],
            ],
            closing:
              "We'll call shortly to confirm your order before it ships. Nothing to pay until it reaches your door.",
          };
      break;

    case "order_confirmed":
      parts = {
        subject: `Order ${no} confirmed`,
        heading: "Confirmed and being prepared",
        intro: `Good news, ${firstName} — your order is confirmed and we're getting it ready.`,
        rows: [["Total", total]],
        closing: "We'll let you know the moment it's on its way.",
      };
      break;

    case "order_shipped":
      parts = {
        subject: `Your order ${no} is on its way`,
        heading: "On its way to you",
        intro: `Your order has left us, ${firstName}. The courier will call when they're close.`,
        rows:
          order.codAmountMinor > 0
            ? [
                ["To pay on delivery", formatBdt(order.codAmountMinor)],
                ["Payment", "Cash on delivery"],
              ]
            : [["To pay on delivery", "Nothing — already paid"]],
        closing:
          order.codAmountMinor > 0
            ? `Please keep ${formatBdt(order.codAmountMinor)} ready for the courier. Wear it well.`
            : "Nothing to pay at the door. Wear it well.",
      };
      break;

    case "order_cancelled":
      parts = {
        subject: `Order ${no} cancelled`,
        heading: "Your order was cancelled",
        intro: `Hi ${firstName} — your order ${no} has been cancelled.`,
        rows: [["Order total", total]],
        closing:
          "If this is unexpected, just reply to this email or call us and we'll sort it out.",
      };
      break;

    default:
      return null;
  }

  if (!parts) return null;

  const { subject, ...body } = parts;
  return {
    subject: `${subject} · ${BRAND}`,
    html: shell({ ...body, order }),
    text: plain({ ...body, order }),
  };
}
