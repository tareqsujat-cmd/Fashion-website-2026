import { createHash, randomInt } from "node:crypto";
import { and, desc, eq, gte, isNull, sql } from "drizzle-orm";
import type { Db } from "../auth/seed";
import { phoneVerifications } from "../db/orders";
import { getSmsProvider } from "../sms/registry";
import { otpMessage } from "../sms/messages";

/**
 * Phone one-time passwords.
 *
 * With cash on delivery there is no card, no hold, and no guarantee. The verified
 * phone number IS the anti-fraud control — it is the difference between an order
 * and an anonymous request to send a stranger a garment. So this is not a nicety.
 *
 * ── Two things that cost real money if got wrong ────────────────────────────
 *
 * 1. RATE LIMITING. Every SMS costs a fraction of a taka. An un-limited "send
 *    OTP" endpoint is a way for a stranger to spend your money: loop the button,
 *    and you pay for every message. Limits are enforced per phone AND per IP.
 *
 * 2. HASHED CODES. The code is stored as a SHA-256 digest, like any other
 *    credential. A database leak must not hand an attacker a working code.
 *    SHA-256 rather than argon2 because verification happens on a hot path and
 *    the code expires in minutes — but it is never stored in the clear.
 */

export const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
export const OTP_MAX_ATTEMPTS = 5;
/** Per phone number, per window. */
export const OTP_MAX_SENDS_PER_HOUR = 5;
/** Per IP, per window — stops one attacker cycling through phone numbers. */
export const OTP_MAX_SENDS_PER_IP_PER_HOUR = 15;
const RATE_WINDOW_MS = 60 * 60 * 1000;

export class OtpError extends Error {
  readonly code:
    | "rate_limited"
    | "invalid_phone"
    | "expired"
    | "too_many_attempts"
    | "incorrect"
    | "send_failed";
  constructor(code: OtpError["code"], message: string) {
    super(message);
    this.name = "OtpError";
    this.code = code;
  }
}

/**
 * Normalise a Bangladeshi mobile number to E.164 (+8801XXXXXXXXX).
 *
 * Accepts 01712345678, 8801712345678, +8801712345678. Returns null if it is not
 * a valid BD mobile — operator prefixes are 013–019.
 */
export function normalisePhone(input: string): string | null {
  const digits = input.replace(/[^\d]/g, "");

  let local: string | null = null;
  if (/^01[3-9]\d{8}$/.test(digits)) local = digits;
  else if (/^8801[3-9]\d{8}$/.test(digits)) local = digits.slice(2);
  else if (/^01[3-9]\d{8}$/.test(digits.slice(-11))) local = digits.slice(-11);

  return local ? `+88${local}` : null;
}

function hashCode(phone: string, code: string): string {
  // Salted with the phone number, so identical codes for different numbers do
  // not share a digest.
  return createHash("sha256").update(`${phone}:${code}`).digest("hex");
}

/** Cryptographically random. Math.random() is not acceptable for a credential. */
export function generateCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export interface SentOtp {
  phone: string;
  /**
   * The plaintext code. sendOtp now dispatches the SMS itself, so this is
   * returned only for the DEV echo (gated on NODE_ENV) that makes the flow
   * testable without a real handset. Never logged in production.
   */
  code: string;
  expiresAt: Date;
}

export async function sendOtp(
  db: Db,
  rawPhone: string,
  opts: { ip?: string | null } = {},
  now: Date = new Date(),
): Promise<SentOtp> {
  const phone = normalisePhone(rawPhone);
  if (!phone) {
    throw new OtpError(
      "invalid_phone",
      "Enter a valid Bangladeshi mobile number.",
    );
  }

  const windowStart = new Date(now.getTime() - RATE_WINDOW_MS);

  const [byPhone] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(phoneVerifications)
    .where(
      and(
        eq(phoneVerifications.phone, phone),
        gte(phoneVerifications.createdAt, windowStart),
      ),
    );

  if ((byPhone?.n ?? 0) >= OTP_MAX_SENDS_PER_HOUR) {
    throw new OtpError(
      "rate_limited",
      "Too many codes requested. Please try again in an hour.",
    );
  }

  if (opts.ip) {
    const [byIp] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(phoneVerifications)
      .where(
        and(
          eq(phoneVerifications.ip, opts.ip),
          gte(phoneVerifications.createdAt, windowStart),
        ),
      );
    if ((byIp?.n ?? 0) >= OTP_MAX_SENDS_PER_IP_PER_HOUR) {
      throw new OtpError(
        "rate_limited",
        "Too many codes requested. Please try again in an hour.",
      );
    }
  }

  const code = generateCode();
  const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

  await db.insert(phoneVerifications).values({
    phone,
    codeHash: hashCode(phone, code),
    expiresAt,
    ip: opts.ip ?? null,
  });

  // Actually deliver it. In dev/test this goes to the console provider (no
  // network); with real credentials it goes to BulkSMSBD. A send failure is
  // surfaced rather than swallowed — a customer who never receives the code must
  // see an error, not a silent dead end. The stored row still counts toward the
  // rate limit, which is the correct, conservative behaviour.
  try {
    await getSmsProvider().send(phone, otpMessage(code, Math.round(OTP_TTL_MS / 60000)));
  } catch {
    throw new OtpError(
      "send_failed",
      "We couldn't send the code just now. Please try again in a moment.",
    );
  }

  return { phone, code, expiresAt };
}

/**
 * Verify a submitted code against the most recent unverified challenge.
 *
 * Attempts are counted on the row, so the six-digit space cannot be walked: five
 * wrong guesses burn the challenge and a new code must be requested.
 */
export async function verifyOtp(
  db: Db,
  rawPhone: string,
  code: string,
  now: Date = new Date(),
): Promise<string> {
  const phone = normalisePhone(rawPhone);
  if (!phone) {
    throw new OtpError("invalid_phone", "Enter a valid Bangladeshi mobile number.");
  }

  const [row] = await db
    .select({
      id: phoneVerifications.id,
      codeHash: phoneVerifications.codeHash,
      expiresAt: phoneVerifications.expiresAt,
      attempts: phoneVerifications.attempts,
    })
    .from(phoneVerifications)
    .where(
      and(
        eq(phoneVerifications.phone, phone),
        isNull(phoneVerifications.verifiedAt),
      ),
    )
    .orderBy(desc(phoneVerifications.createdAt))
    .limit(1);

  if (!row) {
    throw new OtpError("expired", "Request a new code.");
  }
  if (row.expiresAt.getTime() <= now.getTime()) {
    throw new OtpError("expired", "That code has expired. Request a new one.");
  }
  if (row.attempts >= OTP_MAX_ATTEMPTS) {
    throw new OtpError(
      "too_many_attempts",
      "Too many incorrect attempts. Request a new code.",
    );
  }

  const cleaned = code.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(cleaned) || hashCode(phone, cleaned) !== row.codeHash) {
    await db
      .update(phoneVerifications)
      .set({ attempts: row.attempts + 1 })
      .where(eq(phoneVerifications.id, row.id));
    throw new OtpError("incorrect", "That code is not correct.");
  }

  await db
    .update(phoneVerifications)
    .set({ verifiedAt: now })
    .where(eq(phoneVerifications.id, row.id));

  return phone;
}

/** Was this phone verified recently enough to place an order? */
export async function isPhoneVerified(
  db: Db,
  phone: string,
  withinMs = 30 * 60 * 1000,
  now: Date = new Date(),
): Promise<boolean> {
  const normalised = normalisePhone(phone);
  if (!normalised) return false;

  const [row] = await db
    .select({ verifiedAt: phoneVerifications.verifiedAt })
    .from(phoneVerifications)
    .where(
      and(
        eq(phoneVerifications.phone, normalised),
        sql`${phoneVerifications.verifiedAt} is not null`,
        gte(
          phoneVerifications.verifiedAt,
          new Date(now.getTime() - withinMs),
        ),
      ),
    )
    .orderBy(desc(phoneVerifications.verifiedAt))
    .limit(1);

  return Boolean(row?.verifiedAt);
}
