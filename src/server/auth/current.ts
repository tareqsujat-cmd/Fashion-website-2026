import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "../db/client";
import type { Database } from "../db/client";
import { adminUsers } from "../db/schema";
import { resolveAdminPrincipal } from "./principal";
import { ADMIN_COOKIE } from "./session";
import { PERMISSIONS } from "./rbac";
import type { AdminPrincipal, Permission } from "./rbac";

/**
 * TEMPORARY development bypass of the admin login (added 2026-07-24 at the
 * owner's request, to work on the panel without credentials). It is armed only
 * when BOTH are true, so it cannot possibly reach a production deploy:
 *   · NODE_ENV is not "production"  (a `next build` / `next start` disarms it)
 *   · ADMIN_AUTH_BYPASS === "1"     (an explicit opt-in in .env.local)
 *
 * MUST BE REMOVED before the site is public. The proxy honours the same flag,
 * and every admin page shows a banner while it is on. See the launch backlog.
 */
export const DEV_AUTH_BYPASS =
  process.env.NODE_ENV !== "production" && process.env.ADMIN_AUTH_BYPASS === "1";

/** A synthetic full-permission principal, bound to a REAL admin row so audit
 *  writes and `updated_by` foreign keys still resolve. Dev bypass only. */
async function bypassPrincipal(db: Database): Promise<AdminPrincipal | null> {
  const rows = await db.select({ id: adminUsers.id }).from(adminUsers).limit(1);
  const id = rows[0]?.id;
  if (!id) return null;
  return {
    adminUserId: id,
    permissions: new Set<Permission>(Object.values(PERMISSIONS)),
  };
}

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
  let principal = await resolveAdminPrincipal(db, token);

  // Dev-only: stand in a full-permission principal when there is no real
  // session, so the panel is reachable without logging in. Disarmed in
  // production and without the explicit flag — see DEV_AUTH_BYPASS.
  if (!principal && DEV_AUTH_BYPASS) {
    principal = await bypassPrincipal(db);
  }

  if (!principal) redirect("/admin/login");

  return { db, principal };
}
