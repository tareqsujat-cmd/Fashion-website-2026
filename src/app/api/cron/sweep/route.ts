import { timingSafeEqual } from "node:crypto";
import { getDb } from "@/server/db/client";
import { sweepExpiredOrders } from "@/server/orders/sweep";

/**
 * The reservation sweeper, as a scheduled endpoint.
 *
 * Call this on a timer (system cron on the VPS, or a platform scheduler). Every
 * few minutes is plenty — the cost of being late is only that an abandoned order
 * holds its stock a little longer.
 *
 *   * / 5 * * * *  curl -fsS -H "Authorization: Bearer $CRON_SECRET" \
 *                    https://your-domain/api/cron/sweep
 *
 * AUTHENTICATED, because this endpoint cancels orders. An open URL that cancels
 * orders is an open URL for cancelling other people's orders. It requires a
 * bearer token compared in constant time, and if CRON_SECRET is unset the route
 * refuses to run at all rather than defaulting to open.
 */

export const dynamic = "force-dynamic";

function authorised(request: Request): boolean {
  const secret = process.env["CRON_SECRET"];
  // Fail closed. A missing secret disables the endpoint; it never means "allow".
  if (!secret || secret.length < 16) return false;

  const header = request.headers.get("authorization") ?? "";
  const presented = header.startsWith("Bearer ") ? header.slice(7) : "";

  const a = Buffer.from(presented);
  const b = Buffer.from(secret);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

async function handle(request: Request): Promise<Response> {
  if (!authorised(request)) {
    // 404, not 401 — an unauthenticated caller learns nothing about what is here.
    return new Response("Not found", { status: 404 });
  }

  const swept = await sweepExpiredOrders(getDb());

  return Response.json({
    ok: true,
    swept: swept.length,
    orders: swept.map((s) => ({ orderNumber: s.orderNumber, from: s.from })),
  });
}

export const GET = handle;
export const POST = handle;
