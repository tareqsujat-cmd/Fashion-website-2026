/**
 * Dashboard vocabulary.
 *
 * Status labels and tones live HERE and nowhere else. Before this, the admin
 * printed raw enum values ("pending_verification") while the account area had
 * its own private label map ("Awaiting confirmation") — so the same order read
 * as two different things depending on who was looking at it. One map, one
 * truth, both dashboards.
 *
 * Pure data: no React, no server imports. Safe for client and server alike.
 */

export type Tone = "neutral" | "gold" | "positive" | "warning" | "danger";

export interface StatusMeta {
  label: string;
  tone: Tone;
  /** What it means, for tooltips and empty states. */
  hint?: string;
}

export const FULFILMENT_STATUS: Record<string, StatusMeta> = {
  awaiting_payment: {
    label: "Awaiting payment",
    tone: "warning",
    hint: "The customer is paying online. Stock is held until they finish.",
  },
  pending_verification: {
    label: "Awaiting confirmation",
    tone: "gold",
    hint: "Needs the confirmation call before it can be dispatched.",
  },
  verified: { label: "Confirmed", tone: "positive" },
  processing: { label: "Preparing", tone: "positive" },
  packed: { label: "Packed", tone: "positive" },
  shipped: { label: "Shipped", tone: "positive" },
  delivered: { label: "Delivered", tone: "positive" },
  completed: { label: "Completed", tone: "positive" },
  cancelled: { label: "Cancelled", tone: "neutral" },
  rejected: { label: "Rejected", tone: "danger" },
  returned: { label: "Returned", tone: "warning" },
  rto: {
    label: "Refused at door",
    tone: "danger",
    hint: "The defining cash-on-delivery loss: the parcel travelled and came back.",
  },
};

export const PAYMENT_STATUS: Record<string, StatusMeta> = {
  due: { label: "Due", tone: "neutral" },
  paid: { label: "Paid", tone: "positive" },
  collected: { label: "Cash collected", tone: "positive" },
  settled: { label: "Settled", tone: "positive" },
  refunded: { label: "Refunded", tone: "warning" },
  failed: { label: "Failed", tone: "danger" },
};

export const PAYMENT_METHOD: Record<string, string> = {
  cod: "Cash on delivery",
  sslcommerz: "Paid online",
  bkash: "bKash",
  bank_transfer: "Bank transfer",
};

export function fulfilmentMeta(status: string): StatusMeta {
  return (
    FULFILMENT_STATUS[status] ?? { label: status.replace(/_/g, " "), tone: "neutral" }
  );
}

export function paymentMeta(status: string): StatusMeta {
  return (
    PAYMENT_STATUS[status] ?? { label: status.replace(/_/g, " "), tone: "neutral" }
  );
}

/** Tailwind classes per tone. Kept together so tones cannot drift per component. */
export const TONE_CLASS: Record<Tone, string> = {
  neutral: "border-white/12 bg-white/[0.04] text-mist",
  gold: "border-gold/35 bg-gold/10 text-gold",
  positive: "border-emerald-400/25 bg-emerald-400/10 text-emerald-300",
  warning: "border-amber-400/25 bg-amber-400/10 text-amber-300",
  danger: "border-bordeaux-soft/30 bg-bordeaux-soft/10 text-bordeaux-soft",
};
