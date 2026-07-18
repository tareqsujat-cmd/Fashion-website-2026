/**
 * ⚠️ QUARANTINED — UNVERIFIED CODE ⚠️
 *
 * This is the real SSLCommerz client. It has NEVER been run against SSLCommerz,
 * not even the sandbox, because this environment has no sandbox credentials and
 * no network egress to tokenized.sandbox.bka.sh / sslcommerz.com. Treat every
 * line below as a best-effort transcription of the documented API, not as
 * something proven to work.
 *
 * What IS proven (by the fake provider and its tests) is everything AROUND this
 * file: the `awaiting_payment` state, stock held during the redirect, the
 * initiate → redirect → callback → settle lifecycle, amount re-checking, and the
 * refusal to trust an unsigned/replayed callback. Swapping this provider in for
 * the fake changes only the two methods here.
 *
 * Before going live, this needs: real store_id/store_passwd, a run through the
 * sandbox, and confirmation that (a) initiate returns a GatewayPageURL and
 * (b) the validation API call actually gates a forged success callback.
 *
 * Docs: https://developer.sslcommerz.com/  (Sandbox + IPN/validation sections)
 */

import {
  PaymentError,
  type CallbackResult,
  type InitiateResult,
  type PaymentIntent,
  type PaymentProvider,
} from "./provider";

interface SslcommerzConfig {
  storeId: string;
  storePasswd: string;
  /** e.g. https://sandbox.sslcommerz.com (sandbox) or https://securepay.sslcommerz.com */
  baseUrl: string;
  /** Public origin of THIS site, for building success/fail/cancel/ipn URLs. */
  siteUrl: string;
}

function loadConfig(): SslcommerzConfig {
  const storeId = process.env["SSLCOMMERZ_STORE_ID"];
  const storePasswd = process.env["SSLCOMMERZ_STORE_PASSWD"];
  const baseUrl = process.env["SSLCOMMERZ_BASE_URL"];
  const siteUrl = process.env["NEXT_PUBLIC_SITE_URL"];
  if (!storeId || !storePasswd || !baseUrl || !siteUrl) {
    throw new PaymentError(
      "provider_unavailable",
      "SSLCommerz is not configured (SSLCOMMERZ_STORE_ID / _STORE_PASSWD / _BASE_URL / NEXT_PUBLIC_SITE_URL). This provider is unverified and disabled until credentials exist.",
    );
  }
  return { storeId, storePasswd, baseUrl, siteUrl };
}

/** SSLCommerz works in whole taka, not poisha. */
function minorToTaka(minor: number): string {
  return (minor / 100).toFixed(2);
}

export const sslcommerzProvider: PaymentProvider = {
  method: "sslcommerz",
  timing: "prepaid",

  async initiate(intent: PaymentIntent): Promise<InitiateResult> {
    const cfg = loadConfig();
    const callbackBase = `${cfg.siteUrl}/api/payments/sslcommerz`;

    const body = new URLSearchParams({
      store_id: cfg.storeId,
      store_passwd: cfg.storePasswd,
      total_amount: minorToTaka(intent.amountMinor),
      currency: "BDT",
      // tran_id must be echoed back in the callback; we key off the order number.
      tran_id: intent.orderNumber,
      success_url: `${callbackBase}/callback?result=success`,
      fail_url: `${callbackBase}/callback?result=fail`,
      cancel_url: `${callbackBase}/callback?result=cancel`,
      ipn_url: `${callbackBase}/ipn`,
      shipping_method: "Courier",
      product_name: `Order ${intent.orderNumber}`,
      product_category: "Apparel",
      product_profile: "physical-goods",
      cus_name: intent.customerName,
      cus_email: intent.customerEmail ?? "noreply@tareqandco.com",
      cus_phone: intent.customerPhone,
      cus_add1: "N/A",
      cus_city: "Dhaka",
      cus_country: "Bangladesh",
    });

    const res = await fetch(`${cfg.baseUrl}/gwprocess/v4/api.php`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    if (!res.ok) {
      throw new PaymentError("provider_unavailable", `SSLCommerz init HTTP ${res.status}.`);
    }
    const json = (await res.json()) as {
      status?: string;
      sessionkey?: string;
      GatewayPageURL?: string;
      failedreason?: string;
    };
    if (json.status !== "SUCCESS" || !json.GatewayPageURL || !json.sessionkey) {
      throw new PaymentError(
        "provider_unavailable",
        `SSLCommerz init rejected: ${json.failedreason ?? json.status ?? "unknown"}.`,
      );
    }
    return { redirectUrl: json.GatewayPageURL, gatewayRef: json.sessionkey };
  },

  async parseCallback(raw: Record<string, string>): Promise<CallbackResult> {
    const cfg = loadConfig();
    const orderNumber = raw["tran_id"] ?? "";
    if (!orderNumber) {
      throw new PaymentError("unknown_order", "Callback missing tran_id.");
    }

    // The posted `status` is a hint only. Customer-facing cancel/fail we accept
    // at face value (nothing was charged), but a claimed SUCCESS is NOT trusted
    // until the server-to-server validation API confirms it below.
    const posted = (raw["status"] ?? "").toUpperCase();
    if (posted === "FAILED") {
      return { orderNumber, outcome: "failed", amountMinor: 0, gatewayRef: raw["val_id"] ?? "", instrument: null };
    }
    if (posted === "CANCELLED") {
      return { orderNumber, outcome: "cancelled", amountMinor: 0, gatewayRef: raw["val_id"] ?? "", instrument: null };
    }

    const valId = raw["val_id"] ?? "";
    if (!valId) {
      throw new PaymentError("bad_signature", "Success callback without val_id.");
    }

    // Trusted verification: ask SSLCommerz directly whether this val_id is valid.
    const url = new URL(`${cfg.baseUrl}/validator/api/validationserverAPI.php`);
    url.searchParams.set("val_id", valId);
    url.searchParams.set("store_id", cfg.storeId);
    url.searchParams.set("store_passwd", cfg.storePasswd);
    url.searchParams.set("format", "json");

    const res = await fetch(url, { method: "GET" });
    if (!res.ok) {
      throw new PaymentError("provider_unavailable", `Validation HTTP ${res.status}.`);
    }
    const v = (await res.json()) as {
      status?: string; // VALID | VALIDATED | INVALID_TRANSACTION | FAILED
      tran_id?: string;
      amount?: string;
      currency?: string;
      card_type?: string;
    };

    if (v.status !== "VALID" && v.status !== "VALIDATED") {
      return { orderNumber, outcome: "failed", amountMinor: 0, gatewayRef: valId, instrument: v.card_type ?? null };
    }
    if (v.tran_id !== orderNumber) {
      throw new PaymentError("unknown_order", "Validated tran_id does not match callback.");
    }

    // Convert the validated figure to integer poisha. The cross-check against
    // the order's own total happens in settlePrepaidOrder; here we only insist
    // the gateway gave us a sane number and the right currency.
    const paidMinor = Math.round(Number(v.amount) * 100);
    if (!Number.isInteger(paidMinor) || paidMinor <= 0) {
      throw new PaymentError("amount_mismatch", `Validated amount not usable: ${v.amount}.`);
    }
    if ((v.currency ?? "BDT") !== "BDT") {
      throw new PaymentError("amount_mismatch", `Unexpected currency ${v.currency}.`);
    }

    return {
      orderNumber,
      outcome: "succeeded",
      amountMinor: paidMinor,
      gatewayRef: valId,
      instrument: v.card_type ?? null,
    };
  },
};
