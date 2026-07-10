import { and, eq, isNull } from "drizzle-orm";
import {
  adminSessions,
  adminUserRoles,
  adminUsers,
  permissions,
  rolePermissions,
} from "../db/schema";
import type { Db } from "./seed";
import type { AdminPrincipal, Permission } from "./rbac";
import { hashSessionToken, isSessionValid } from "./session";

/**
 * Resolve an opaque session token into an authorisation principal.
 *
 * Returns `null` for every failure mode — unknown token, revoked session,
 * expired session, suspended or locked account. The caller cannot distinguish
 * between them, which is deliberate: an attacker probing tokens learns nothing.
 *
 * Permissions are read from the database on each resolution rather than baked
 * into the cookie. That is the whole point of a server-side session: revoking a
 * role takes effect on the next request, not when a token happens to expire.
 */
export async function resolveAdminPrincipal(
  db: Db,
  token: string | undefined,
  now: Date = new Date(),
): Promise<AdminPrincipal | null> {
  if (!token) return null;

  const tokenHash = hashSessionToken(token);

  const sessions = await db
    .select({
      adminUserId: adminSessions.adminUserId,
      expiresAt: adminSessions.expiresAt,
      revokedAt: adminSessions.revokedAt,
      status: adminUsers.status,
      lockedUntil: adminUsers.lockedUntil,
    })
    .from(adminSessions)
    .innerJoin(adminUsers, eq(adminUsers.id, adminSessions.adminUserId))
    .where(eq(adminSessions.tokenHash, tokenHash))
    .limit(1);

  const session = sessions[0];
  if (!session) return null;
  if (!isSessionValid(session, now)) return null;
  if (session.status !== "active") return null;
  if (session.lockedUntil && session.lockedUntil.getTime() > now.getTime()) {
    return null;
  }

  const rows = await db
    .select({ key: permissions.key })
    .from(adminUserRoles)
    .innerJoin(rolePermissions, eq(rolePermissions.roleId, adminUserRoles.roleId))
    .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
    .where(eq(adminUserRoles.adminUserId, session.adminUserId));

  return {
    adminUserId: session.adminUserId,
    permissions: new Set(rows.map((r) => r.key as Permission)),
  };
}

/** Revoke a single session (logout). */
export async function revokeSession(
  db: Db,
  token: string,
  now: Date = new Date(),
): Promise<void> {
  await db
    .update(adminSessions)
    .set({ revokedAt: now })
    .where(
      and(
        eq(adminSessions.tokenHash, hashSessionToken(token)),
        isNull(adminSessions.revokedAt),
      ),
    );
}

/** Revoke every session for a user — used on password change and on dismissal. */
export async function revokeAllSessionsForAdmin(
  db: Db,
  adminUserId: string,
  now: Date = new Date(),
): Promise<void> {
  await db
    .update(adminSessions)
    .set({ revokedAt: now })
    .where(
      and(
        eq(adminSessions.adminUserId, adminUserId),
        isNull(adminSessions.revokedAt),
      ),
    );
}
