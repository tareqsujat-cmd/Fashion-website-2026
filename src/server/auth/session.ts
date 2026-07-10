import { createHash, randomBytes } from "node:crypto";

/**
 * Opaque session tokens.
 *
 * The token handed to the browser is 256 bits of CSPRNG output. What we persist
 * is only its SHA-256 digest, so a database disclosure yields no usable
 * sessions. There is no signature to verify and no payload to tamper with —
 * the token carries zero meaning outside the sessions table.
 *
 * SHA-256 (not argon2) is correct here: the token is high-entropy and
 * unguessable, so there is nothing to brute-force, and session validation runs
 * on every request. Slow hashing would be a self-inflicted DoS.
 *
 * Cookie names are `__Host-` prefixed. That prefix is enforced by the browser:
 * it requires Secure, Path=/, and *no Domain attribute*, which means a
 * compromised sibling subdomain cannot overwrite the cookie.
 */

export const ADMIN_COOKIE = "__Host-admin_sess";
export const CUSTOMER_COOKIE = "__Host-cust_sess";

/** Admin sessions are short-lived; customer sessions may persist. */
export const ADMIN_SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
export const CUSTOMER_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export interface IssuedSession {
  /** Give this to the browser. Never store it. */
  token: string;
  /** Store this. Never send it anywhere. */
  tokenHash: string;
  expiresAt: Date;
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function issueSession(ttlMs: number, now: Date = new Date()): IssuedSession {
  const token = randomBytes(32).toString("base64url");
  return {
    token,
    tokenHash: hashSessionToken(token),
    expiresAt: new Date(now.getTime() + ttlMs),
  };
}

export interface SessionRecord {
  expiresAt: Date;
  revokedAt: Date | null;
}

/**
 * A session is valid only if it exists, has not been revoked, and has not
 * expired. Expiry is re-checked in the application even though the query
 * filters on it, because clock skew and cached rows are real.
 */
export function isSessionValid(
  session: SessionRecord | undefined,
  now: Date = new Date(),
): boolean {
  if (!session) return false;
  if (session.revokedAt !== null) return false;
  return session.expiresAt.getTime() > now.getTime();
}

/** Cookie attributes. `SameSite=Strict` for admin: no cross-site request ever needs it. */
export function adminCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    secure: true,
    sameSite: "strict",
    path: "/",
    expires: expiresAt,
  } as const;
}

/** `Lax` for customers so returning from an external link keeps them signed in. */
export function customerCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  } as const;
}
