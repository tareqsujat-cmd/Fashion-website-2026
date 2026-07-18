import { usingRealGateway } from "@/server/payments/registry";
import { signFakeCallback } from "@/server/payments/signing";

/**
 * The FAKE gateway page.
 *
 * Stands in for SSLCommerz's hosted payment page during tests and local runs.
 * It renders two signed choices — pay or cancel — and posts the customer back to
 * the same callback route the real gateway uses. The signatures are computed
 * HERE, server-side with the shared secret, so the browser cannot forge a
 * "succeeded" it was never given (the callback re-verifies them).
 *
 * Refuses to exist the moment a real gateway is configured, so it can never be
 * an alternate, unpriced way to mark an order paid in production.
 */

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  if (usingRealGateway()) {
    return new Response("Not found", { status: 404 });
  }

  const url = new URL(request.url);
  const order = url.searchParams.get("order") ?? "";
  const amountMinor = Number(url.searchParams.get("amount") ?? "0");
  const gatewayRef = url.searchParams.get("ref") ?? "";

  if (!order || !gatewayRef || !Number.isInteger(amountMinor)) {
    return new Response("Bad request", { status: 400 });
  }

  const link = (outcome: "succeeded" | "cancelled") => {
    const sig = signFakeCallback({ orderNumber: order, outcome, amountMinor, gatewayRef });
    const p = new URLSearchParams({
      order,
      outcome,
      amount: String(amountMinor),
      ref: gatewayRef,
      sig,
    });
    return `/api/payments/sslcommerz/callback?${p.toString()}`;
  };

  const taka = `৳${(amountMinor / 100).toLocaleString("en-US")}`;
  const esc = (s: string) => s.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`);

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mock Payment Gateway</title>
<style>
  :root{color-scheme:light dark}
  body{margin:0;font:16px/1.5 system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;background:#0e0e10;color:#f4f4f5}
  .card{width:min(92vw,380px);background:#18181b;border:1px solid #27272a;border-radius:16px;padding:28px}
  .tag{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#a1a1aa}
  h1{font-size:20px;margin:.4em 0 .1em}
  .amt{font-size:34px;font-weight:700;margin:.2em 0 .1em}
  .ord{color:#a1a1aa;font-size:13px;margin-bottom:22px}
  a.btn{display:block;text-align:center;text-decoration:none;padding:13px;border-radius:10px;font-weight:600;margin-top:10px}
  .pay{background:#e11d8f;color:#fff}
  .cancel{background:transparent;color:#a1a1aa;border:1px solid #3f3f46}
  .note{margin-top:18px;font-size:11px;color:#71717a;text-align:center}
</style></head>
<body><div class="card">
  <div class="tag">Mock Gateway — test only</div>
  <h1>Confirm payment</h1>
  <div class="amt">${taka}</div>
  <div class="ord">Order ${esc(order)}</div>
  <a class="btn pay" id="pay" href="${link("succeeded")}">Pay ${taka}</a>
  <a class="btn cancel" id="cancel" href="${link("cancelled")}">Cancel</a>
  <div class="note">No real money moves. This page replaces SSLCommerz until live credentials exist.</div>
</div></body></html>`;

  return new Response(html, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}
