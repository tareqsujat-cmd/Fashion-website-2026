/**
 * The payment abstraction.
 *
 * One interface sits between the order pipeline and whichever gateway is moving
 * money. The pipeline never imports SSLCommerz, or bKash, or anything with a
 * network address — it only ever holds a `PaymentProvider`. That is what let us
 * build and PROVE the prepaid lifecycle against a fake, in-process provider,
 * while the real SSLCommerz client stays quarantined and untested (see
 * ./sslcommerz.ts) until it can be exercised against sandbox credentials.
 *
 * Two shapes of provider, distinguished by `timing`:
 *   postpaid (COD)  — no redirect, no settlement step; money arrives at the door.
 *   prepaid (online)— `initiate()` returns a URL to send the customer to, then a
 *                     signed `callback` comes back which `parseCallback()` turns
 *                     into a verified result.
 */

import type { PaymentMethod, PaymentTiming } from "./types";

/** What the order layer knows about a payment before any redirect. */
export interface PaymentIntent {
  orderNumber: string;
  /** Integer minor units (poisha). The single source of truth for the charge. */
  amountMinor: number;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
}

/** Where to send the browser once a prepaid charge has been initiated. */
export interface InitiateResult {
  /** The gateway page to redirect the customer to. */
  redirectUrl: string;
  /**
   * The gateway's own identifier for this attempt (SSLCommerz sessionkey /
   * tran_id echo). Stored so a later callback can be matched to this order and
   * a replay of an old callback rejected.
   */
  gatewayRef: string;
}

/** The verified outcome of a prepaid charge, parsed from a gateway callback. */
export interface CallbackResult {
  orderNumber: string;
  outcome: "succeeded" | "failed" | "cancelled";
  amountMinor: number;
  /** Gateway transaction id (val_id / bank_tran_id) for the audit trail. */
  gatewayRef: string;
  /** Which wallet/card the customer actually used, if the gateway reports it. */
  instrument: string | null;
}

export class PaymentError extends Error {
  readonly code:
    | "amount_mismatch" // callback amount != order amount — never trust it
    | "bad_signature" // callback failed verification — treat as forged
    | "unknown_order"
    | "provider_unavailable"
    | "not_supported";
  constructor(
    code: PaymentError["code"],
    message: string,
  ) {
    super(message);
    this.name = "PaymentError";
    this.code = code;
  }
}

export interface PaymentProvider {
  readonly method: PaymentMethod;
  readonly timing: PaymentTiming;

  /**
   * Prepaid only. Begin a charge and return where to send the customer.
   * Postpaid providers do not implement this.
   */
  initiate?(intent: PaymentIntent): Promise<InitiateResult>;

  /**
   * Prepaid only. Authenticate and decode a raw gateway callback (form fields or
   * query params) into a trusted result. MUST reject a forged or replayed
   * callback by throwing PaymentError rather than returning a "succeeded".
   *
   * The returned `amountMinor` is authenticated (covered by the fake signature /
   * confirmed by the SSLCommerz validation API) but is NOT yet checked against
   * the order — settlePrepaidOrder does that cross-check, because only it knows
   * which order this is once the provider has decoded the order number.
   *
   * Async because a real gateway (SSLCommerz) is only trusted after a
   * server-to-server validation call — the posted fields alone are not proof.
   */
  parseCallback?(raw: Record<string, string>): Promise<CallbackResult>;
}

export function isPrepaid(
  p: PaymentProvider,
): p is PaymentProvider & Required<Pick<PaymentProvider, "initiate" | "parseCallback">> {
  return p.timing === "prepaid";
}
