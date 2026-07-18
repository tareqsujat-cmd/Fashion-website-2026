import { and, eq, isNull } from "drizzle-orm";
import type { Db } from "../auth/seed";
import { customers } from "../db/schema";
import { orders } from "../db/orders";
import { normalisePhone, sendOtp, verifyOtp } from "../orders/phone-otp";
import { createCustomerSession, type CustomerPrincipal } from "./session";
import { writeAudit } from "../audit/log";

/**
 * Passwordless customer login.
 *
 * There is no password anywhere in this flow — identity is a Bangladeshi mobile
 * number proven by the same one-time-code system the checkout already uses. A
 * first successful verification simply creates the account; there is no separate
 * "sign up". That also means a customer's prior GUEST orders — placed against
 * this very phone number before they ever logged in — are adopted into their
 * account the moment they authenticate.
 */

export class CustomerAuthError extends Error {
  readonly code: "invalid_phone";
  constructor(code: CustomerAuthError["code"], message: string) {
    super(message);
    this.name = "CustomerAuthError";
    this.code = code;
  }
}

/** Step 1: send a login code. Thin wrapper over the shared OTP sender. */
export async function requestLoginOtp(
  db: Db,
  phone: string,
  meta: { ip?: string | null } = {},
) {
  const normalised = normalisePhone(phone);
  if (!normalised) {
    throw new CustomerAuthError("invalid_phone", "Enter a valid Bangladeshi mobile number.");
  }
  return sendOtp(db, phone, meta);
}

export interface LoginResult {
  token: string;
  expiresAt: Date;
  customer: CustomerPrincipal;
  /** Past guest orders adopted into the account by this login. */
  linkedOrders: number;
  isNewAccount: boolean;
}

/**
 * Step 2: verify the code and establish a session.
 *
 * verifyOtp throws OtpError on a bad/expired/exhausted code, so a caller can
 * surface that distinctly. Everything after it only runs once the phone is
 * genuinely proven.
 */
export async function verifyLoginOtp(
  db: Db,
  phone: string,
  code: string,
  meta: { ip?: string | null; userAgent?: string | null } = {},
  now: Date = new Date(),
): Promise<LoginResult> {
  // Throws OtpError if the code is wrong/expired/burned. Returns E.164 phone.
  const verifiedPhone = await verifyOtp(db, phone, code, now);

  // Find-or-create the account keyed on the verified phone.
  const existing = await db
    .select()
    .from(customers)
    .where(eq(customers.phone, verifiedPhone))
    .limit(1);

  let customerId: string;
  let name: string | null;
  let email: string | null;
  let isNewAccount = false;

  if (existing[0]) {
    customerId = existing[0].id;
    name = existing[0].name;
    email = existing[0].email;
    await db
      .update(customers)
      .set({ lastLoginAt: now, phoneVerifiedAt: now, updatedAt: now })
      .where(eq(customers.id, customerId));
  } else {
    const inserted = await db
      .insert(customers)
      .values({
        phone: verifiedPhone,
        phoneVerifiedAt: now,
        lastLoginAt: now,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: customers.id });
    customerId = inserted[0]!.id;
    name = null;
    email = null;
    isNewAccount = true;
  }

  // Adopt prior guest orders placed against this phone. Their contact details
  // were snapshotted, so nothing about the orders changes except ownership.
  const linked = await db
    .update(orders)
    .set({ customerId })
    .where(and(eq(orders.customerPhone, verifiedPhone), isNull(orders.customerId)))
    .returning({ id: orders.id });

  const { token, expiresAt } = await createCustomerSession(db, customerId, meta, now);

  await writeAudit(db, {
    actorType: "customer",
    actorId: customerId,
    action: isNewAccount ? "customer.register" : "customer.login",
    entity: "customer",
    entityId: customerId,
    after: { phone: verifiedPhone, linkedOrders: linked.length },
    ip: meta.ip ?? null,
  });

  return {
    token,
    expiresAt,
    customer: { customerId, name, phone: verifiedPhone, email },
    linkedOrders: linked.length,
    isNewAccount,
  };
}

/** Update the customer's own profile fields (name, optional email). */
export async function updateProfile(
  db: Db,
  customerId: string,
  patch: { name?: string; email?: string | null },
  now: Date = new Date(),
): Promise<void> {
  const set: Record<string, unknown> = { updatedAt: now };
  if (patch.name !== undefined) set["name"] = patch.name.trim() || null;
  if (patch.email !== undefined) set["email"] = patch.email?.trim() || null;
  await db.update(customers).set(set).where(eq(customers.id, customerId));
}
