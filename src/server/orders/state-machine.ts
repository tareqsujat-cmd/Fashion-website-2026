/**
 * The order lifecycle, as a pure function.
 *
 * `(state, event) → state | Error`. No database, no framework, no clock. That
 * means every transition — including the ones that only happen at 3am on a
 * refused delivery — is unit-testable in microseconds, and the rules live in one
 * readable place rather than scattered across route handlers.
 *
 * Two machines, because with cash on delivery payment happens AFTER fulfilment.
 * A single `status` column would have quietly assumed otherwise.
 */

export type FulfillmentStatus =
  | "awaiting_payment" // online prepayment: stock held during the bKash redirect
  | "pending_verification"
  | "verified"
  | "processing"
  | "packed"
  | "shipped"
  | "delivered"
  | "completed"
  | "cancelled"
  | "rejected"
  | "returned"
  | "rto";

export type PaymentStatus =
  | "due"
  | "paid"
  | "collected"
  | "settled"
  | "refunded"
  | "failed";

export type FulfillmentEvent =
  | "payment_succeeded" // online payment cleared → join the normal queue
  | "payment_failed" // online payment failed/abandoned/expired → release stock
  | "verify" // confirmation call succeeded
  | "reject" // unreachable / suspected fraud
  | "start_processing"
  | "pack"
  | "ship"
  | "deliver"
  | "complete"
  | "cancel"
  | "refuse" // customer refused at the door → RTO
  | "return";

/**
 * Allowed fulfilment transitions.
 *
 * Note what is NOT here: you cannot ship an order that was never verified, and
 * you cannot cancel one that has already been delivered. Those are not oversights
 * — an unverified COD parcel is an unsecured loan, and a delivered parcel needs a
 * *return*, not a cancellation.
 */
const FULFILLMENT: Record<FulfillmentStatus, Partial<Record<FulfillmentEvent, FulfillmentStatus>>> = {
  awaiting_payment: {
    // Online prepayment only. Stock is held here so the item is not oversold
    // during the redirect to the gateway. It leaves this state exactly two ways:
    // the payment clears (→ the normal queue) or it does not (→ cancelled,
    // stock released). It cannot be verified or shipped while unpaid.
    payment_succeeded: "pending_verification",
    payment_failed: "cancelled",
    cancel: "cancelled",
  },
  pending_verification: {
    verify: "verified",
    reject: "rejected",
    cancel: "cancelled",
  },
  verified: {
    start_processing: "processing",
    cancel: "cancelled",
  },
  processing: {
    pack: "packed",
    cancel: "cancelled",
  },
  packed: {
    ship: "shipped",
    cancel: "cancelled",
  },
  shipped: {
    deliver: "delivered",
    refuse: "rto", // refused at the door
  },
  delivered: {
    complete: "completed",
    return: "returned",
  },
  completed: {
    return: "returned", // within the returns window
  },
  // Terminal.
  cancelled: {},
  rejected: {},
  returned: {},
  rto: {},
};

/** Statuses at which stock is still held for this order. */
export const RESERVING_STATUSES: readonly FulfillmentStatus[] = [
  // Held during the payment redirect too, so the last item is not sold twice
  // while the customer is on the gateway's page.
  "awaiting_payment",
  "pending_verification",
  "verified",
  "processing",
  "packed",
];

/** Statuses where the order is dead and its stock must go back on the shelf. */
export const RELEASING_STATUSES: readonly FulfillmentStatus[] = [
  "cancelled",
  "rejected",
  "rto",
  "returned",
];

export class InvalidTransitionError extends Error {
  readonly from: FulfillmentStatus;
  readonly event: FulfillmentEvent;
  constructor(from: FulfillmentStatus, event: FulfillmentEvent) {
    super(`Cannot "${event}" an order that is "${from}".`);
    this.name = "InvalidTransitionError";
    this.from = from;
    this.event = event;
  }
}

/** Throws rather than returning null, so a forgotten check cannot fail open. */
export function nextFulfillment(
  from: FulfillmentStatus,
  event: FulfillmentEvent,
): FulfillmentStatus {
  const to = FULFILLMENT[from][event];
  if (!to) throw new InvalidTransitionError(from, event);
  return to;
}

export function canTransition(
  from: FulfillmentStatus,
  event: FulfillmentEvent,
): boolean {
  return FULFILLMENT[from][event] !== undefined;
}

export function allowedEvents(from: FulfillmentStatus): FulfillmentEvent[] {
  return Object.keys(FULFILLMENT[from]) as FulfillmentEvent[];
}

export function isTerminal(status: FulfillmentStatus): boolean {
  return allowedEvents(status).length === 0;
}

export function holdsStock(status: FulfillmentStatus): boolean {
  return RESERVING_STATUSES.includes(status);
}

export function releasesStock(status: FulfillmentStatus): boolean {
  return RELEASING_STATUSES.includes(status);
}

/**
 * The payment side, derived rather than commanded.
 *
 * For COD the money only becomes real when the courier hands over the cash, so
 * `deliver` is what moves payment from `due` to `collected`. For a prepaid order
 * the money cleared before we ever picked the garment, so delivery changes
 * nothing about it.
 */
export function paymentAfter(
  current: PaymentStatus,
  timing: "prepaid" | "postpaid",
  event: FulfillmentEvent,
): PaymentStatus {
  if (timing === "prepaid") {
    // Money already cleared. Only a reversal moves it.
    if (event === "refuse" || event === "return") return "refunded";
    if (event === "cancel" || event === "reject") {
      return current === "paid" ? "refunded" : current;
    }
    return current;
  }

  // Cash on delivery.
  if (event === "deliver") return "collected";
  if (event === "refuse" || event === "reject" || event === "cancel") {
    // Nothing was ever collected, so there is nothing to refund.
    return current === "collected" ? "refunded" : "failed";
  }
  if (event === "return") {
    return current === "collected" || current === "settled" ? "refunded" : current;
  }
  return current;
}
