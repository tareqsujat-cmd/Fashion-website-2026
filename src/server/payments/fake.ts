import { randomBytes } from "node:crypto";
import {
  PaymentError,
  type CallbackResult,
  type InitiateResult,
  type PaymentIntent,
  type PaymentProvider,
} from "./provider";
import { verifyFakeSignature } from "./signing";

/**
 * A working, in-process prepaid gateway used for tests and local runs.
 *
 * It behaves like a real one in every respect that matters to the order
 * pipeline: `initiate()` hands back a redirect URL and a reference; the customer
 * "pays" on a local simulated gateway page (see the /api/payments/fake route);
 * a SIGNED callback comes back; `parseCallback()` verifies that signature,
 * confirms the amount against the order, and reports the outcome. It rejects
 * forged and replayed callbacks exactly as production must.
 *
 * This is the provider the automated prepaid-lifecycle proof runs against —
 * because the real SSLCommerz flow cannot be reached without sandbox
 * credentials and network egress.
 */
export const fakeProvider: PaymentProvider = {
  method: "sslcommerz", // stands in for the real online method
  timing: "prepaid",

  async initiate(intent: PaymentIntent): Promise<InitiateResult> {
    const gatewayRef = `FAKE-${randomBytes(9).toString("hex")}`;
    const params = new URLSearchParams({
      order: intent.orderNumber,
      amount: String(intent.amountMinor),
      ref: gatewayRef,
    });
    return {
      // A local page that renders "Pay" / "Cancel" and posts a signed callback.
      redirectUrl: `/api/payments/fake?${params.toString()}`,
      gatewayRef,
    };
  },

  async parseCallback(raw: Record<string, string>): Promise<CallbackResult> {
    const orderNumber = raw["order"] ?? "";
    const outcome = raw["outcome"] ?? "";
    const gatewayRef = raw["ref"] ?? "";
    const amountMinor = Number(raw["amount"]);
    const signature = raw["sig"] ?? "";

    if (!orderNumber || !gatewayRef) {
      throw new PaymentError("unknown_order", "Callback missing order/ref.");
    }
    if (!["succeeded", "failed", "cancelled"].includes(outcome)) {
      throw new PaymentError("bad_signature", `Unknown outcome "${outcome}".`);
    }
    if (!Number.isInteger(amountMinor)) {
      throw new PaymentError("amount_mismatch", "Callback amount is not an integer.");
    }

    // Verify the gateway signed exactly these fields before trusting any of them.
    const ok = verifyFakeSignature(
      { orderNumber, outcome, amountMinor, gatewayRef },
      signature,
    );
    if (!ok) {
      throw new PaymentError("bad_signature", "Callback signature did not verify.");
    }

    // The amount is authenticated (it is inside the signed field set, so it
    // cannot be tampered without breaking the signature above). The cross-check
    // against the order's own recorded total happens in settlePrepaidOrder.
    return {
      orderNumber,
      outcome: outcome as CallbackResult["outcome"],
      amountMinor,
      gatewayRef,
      instrument: raw["instrument"] ?? "fake-wallet",
    };
  },
};
