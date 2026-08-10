import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "../db/client";
import type { Database } from "../db/client";
import { resolveAdminPrincipal } from "./principal";
import { ADMIN_COOKIE } from "./session";
import type { AdminPrincipal } from "./rbac";

/**
 * Resolve the signed-in administrator for the current request.
 *
 * Every admin page calls this. The proxy only checked that a cookie *exists* —
 * it performs no database lookup, by design, because it may run at a CDN edge.
 * Here the token is resolved against the sessions table, so a forged, expired,
 * revoked, suspended or locked-out cookie yields null and is bounced straight
 * back to the login page.
 *
 * `redirect()` throws (NEXT_REDIRECT), so it must never sit inside a try/catch.
 */
export async function requireAdmin(): Promise<{
  db: Database;
  principal: AdminPrincipal;
}> {
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value;

  const db = getDb();
  const principal = await resolveAdminPrincipal(db, token);

  if (!principal) redirect("/admin/login");

  return { db, principal };
}
