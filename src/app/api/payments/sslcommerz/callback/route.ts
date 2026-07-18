import { getDb } from "@/server/db/client";
import { settlePrepaidOrder } from "@/server/orders/prepaid";
import { getProvider } from "@/server/payments/registry";
import { PaymentError } from "@/server/payments/provider";

/**
 * The online-payment callback.
 *
 * One handler serves BOTH the fake gateway (GET, query params) and real
 * SSLCommerz (POST, form-encoded) — the provider decides how to read and
 * authenticate the raw fields, so the route stays gateway-agnostic. The route's
 * only jobs are: gather the raw params, ask the provider to authenticate them,
 * settle the order, and send the customer somewhere sensible.
 *
 * A forged or failed callback never throws to the customer as a 500; it lands
 * them back on checkout with a status. Money decisions all happen inside
 * settlePrepaidOrder, which is idempotent against the duplicate callback a real
 * gateway will send (success redirect + separate server IPN).
 */

export const dynamic = "force-dynamic";

async function handle(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const raw: Record<string, string> = {};

  if (request.method === "POST") {
    const form = await request.formData();
    for (const [k, v] of form.entries()) raw[k] = String(v);
  }
  // Query params fill any gaps (the fake gateway carries everything here; real
  // SSLCommerz puts result=success|fail|cancel here alongside the POST body).
  for (const [k, v] of url.searchParams.entries()) if (!(k in raw)) raw[k] = v;

  const provider = getProvider("sslcommerz");
  const back = (status: string) =>
    Response.redirect(new URL(`/checkout?payment=${status}`, url.origin), 303);

  if (!provider.parseCallback) return back("error");

  try {
    const result = await provider.parseCallback(raw);
    const settled = await settlePrepaidOrder(getDb(), result);

    if (settled.outcome === "succeeded" && settled.status !== "cancelled") {
      // Paid. Send them to their confirmation page, carrying the capability
      // token so a not-logged-in guest can actually view the order they paid for.
      const dest = new URL(`/order/${settled.orderNumber}`, url.origin);
      if (settled.accessToken) dest.searchParams.set("t", settled.accessToken);
      return Response.redirect(dest, 303);
    }
    // Cancelled or failed at the gateway — nothing was charged.
    return back(settled.outcome);
  } catch (err) {
    // A forged callback, an amount mismatch, or the gateway being unreachable.
    // We do NOT settle anything; the order stays awaiting_payment (its stock
    // reservation will expire and release on its own) and the customer is told
    // it did not go through.
    if (err instanceof PaymentError) return back("error");
    throw err;
  }
}

export const GET = handle;
export const POST = handle;
