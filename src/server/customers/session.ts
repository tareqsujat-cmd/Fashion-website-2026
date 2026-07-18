import { and, eq, isNull } from "drizzle-orm";
import type { Db } from "../auth/seed";
import { customerSessions, customers } from "../db/schema";
import {
  CUSTOMER_SESSION_TTL_MS,
  hashSessionToken,
  isSessionValid,
  issueSession,
} from "../auth/session";

/**
 * Customer sessions.
 *
 * Deliberately the SAME opaque-token design as the admin side (256-bit CSPRNG
 * token handed to the browser, only its SHA-256 digest persisted) — that crypto
 * is already proven, so this file only adds the customer-specific rows and
 * lookups. There is no RBAC here: a customer is simply themselves.
 */

export interface CustomerPrincipal {
  customerId: string;
  name: string | null;
  phone: string;
  email: string | null;
}

/** Create a session row and return the raw token for the cookie. */
export async function createCustomerSession(
  db: Db,
  customerId: string,
  meta: { ip?: string | null; userAgent?: string | null } = {},
  now: Date = new Date(),
): Promise<{ token: string; expiresAt: Date }> {
  const session = issueSession(CUSTOMER_SESSION_TTL_MS, now);
  await db.insert(customerSessions).values({
    customerId,
    tokenHash: session.tokenHash,
    ip: meta.ip ?? null,
    userAgent: meta.userAgent ?? null,
    expiresAt: session.expiresAt,
    createdAt: now,
  });
  return { token: session.token, expiresAt: session.expiresAt };
}

/**
 * Resolve a session token into the customer it belongs to.
 *
 * Returns null for every failure (unknown/revoked/expired token, suspended
 * account) so a probing attacker cannot tell them apart.
 */
export async function resolveCustomer(
  db: Db,
  token: string | undefined,
  now: Date = new Date(),
): Promise<CustomerPrincipal | null> {
  if (!token) return null;

  const rows = await db
    .select({
      customerId: customerSessions.customerId,
      expiresAt: customerSessions.expiresAt,
      revokedAt: customerSessions.revokedAt,
      status: customers.status,
      name: customers.name,
      phone: customers.phone,
      email: customers.email,
    })
    .from(customerSessions)
    .innerJoin(customers, eq(customers.id, customerSessions.customerId))
    .where(eq(customerSessions.tokenHash, hashSessionToken(token)))
    .limit(1);

  const session = rows[0];
  if (!session) return null;
  if (!isSessionValid(session, now)) return null;
  if (session.status !== "active") return null;

  return {
    customerId: session.customerId,
    name: session.name,
    phone: session.phone,
    email: session.email,
  };
}

/** Log out: revoke this one session. */
export async function revokeCustomerSession(
  db: Db,
  token: string,
  now: Date = new Date(),
): Promise<void> {
  await db
    .update(customerSessions)
    .set({ revokedAt: now })
    .where(
      and(
        eq(customerSessions.tokenHash, hashSessionToken(token)),
        isNull(customerSessions.revokedAt),
      ),
    );
}
