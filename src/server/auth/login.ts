import { eq } from "drizzle-orm";
import { adminSessions, adminUsers } from "../db/schema";
import type { Db } from "./seed";
import { hashPassword, verifyPassword } from "./password";
import { ADMIN_SESSION_TTL_MS, issueSession } from "./session";

/**
 * Admin authentication.
 *
 * Two properties matter more than anything else here:
 *
 *  1. No user enumeration. An unknown email and a wrong password must be
 *     indistinguishable — in the response *and* in the time taken. We therefore
 *     verify against a dummy hash when the account does not exist, so an
 *     attacker cannot time the difference between "no such user" (fast, no
 *     argon2) and "wrong password" (slow, one argon2).
 *
 *  2. Fail closed. Every failure returns the same opaque result to the caller's
 *     UI. The `reason` exists only for the audit log.
 */

export const MAX_FAILED_ATTEMPTS = 5;
export const LOCKOUT_MS = 15 * 60 * 1000;

export type LoginFailure =
  | "invalid_credentials"
  | "locked"
  | "suspended";

export type LoginResult =
  | { ok: true; adminUserId: string; requiresTotp: boolean }
  | { ok: false; reason: LoginFailure };

/**
 * A real argon2 hash of a value nobody knows, used to burn the same CPU when
 * the account does not exist. Computed once, lazily.
 */
let dummyHash: string | undefined;
async function getDummyHash(): Promise<string> {
  dummyHash ??= await hashPassword("dummy-password-for-constant-time-login");
  return dummyHash;
}

export async function verifyAdminLogin(
  db: Db,
  email: string,
  password: string,
  now: Date = new Date(),
): Promise<LoginResult> {
  const normalised = email.trim().toLowerCase();

  const rows = await db
    .select({
      id: adminUsers.id,
      passwordHash: adminUsers.passwordHash,
      status: adminUsers.status,
      failedAttempts: adminUsers.failedAttempts,
      lockedUntil: adminUsers.lockedUntil,
      totpEnabledAt: adminUsers.totpEnabledAt,
    })
    .from(adminUsers)
    .where(eq(adminUsers.email, normalised))
    .limit(1);

  const user = rows[0];

  if (!user) {
    // Burn equivalent CPU so response time does not reveal account existence.
    await verifyPassword(await getDummyHash(), password);
    return { ok: false, reason: "invalid_credentials" };
  }

  if (user.lockedUntil && user.lockedUntil.getTime() > now.getTime()) {
    return { ok: false, reason: "locked" };
  }

  const passwordOk = await verifyPassword(user.passwordHash, password);

  if (!passwordOk) {
    const attempts = user.failedAttempts + 1;
    const shouldLock = attempts >= MAX_FAILED_ATTEMPTS;
    await db
      .update(adminUsers)
      .set({
        failedAttempts: shouldLock ? 0 : attempts,
        lockedUntil: shouldLock ? new Date(now.getTime() + LOCKOUT_MS) : null,
      })
      .where(eq(adminUsers.id, user.id));

    return { ok: false, reason: shouldLock ? "locked" : "invalid_credentials" };
  }

  // A suspended account must not authenticate even with the correct password.
  // Checked *after* the password so the failure is not a suspension oracle.
  if (user.status !== "active") {
    return { ok: false, reason: "suspended" };
  }

  await db
    .update(adminUsers)
    .set({ failedAttempts: 0, lockedUntil: null, lastLoginAt: now })
    .where(eq(adminUsers.id, user.id));

  return {
    ok: true,
    adminUserId: user.id,
    requiresTotp: user.totpEnabledAt !== null,
  };
}

/**
 * Issue a session. Call this ONLY after the password *and*, when enrolled, the
 * TOTP code have both been verified. Returns the raw token for the cookie; only
 * its digest is persisted.
 */
export async function createAdminSession(
  db: Db,
  adminUserId: string,
  meta: { ip?: string | null; userAgent?: string | null } = {},
): Promise<{ token: string; expiresAt: Date }> {
  const session = issueSession(ADMIN_SESSION_TTL_MS);
  await db.insert(adminSessions).values({
    adminUserId,
    tokenHash: session.tokenHash,
    expiresAt: session.expiresAt,
    ip: meta.ip ?? null,
    userAgent: meta.userAgent ?? null,
  });
  return { token: session.token, expiresAt: session.expiresAt };
}
