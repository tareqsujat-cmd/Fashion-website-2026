import { Secret, TOTP } from "otpauth";

/**
 * Time-based one-time passwords (RFC 6238) for admin second factor.
 *
 * An admin account can change prices, refund to arbitrary accounts, and read
 * every customer's address. A password alone is not an acceptable control on
 * that authority, so TOTP is mandatory for admins.
 *
 * DANGER: `otpauth`'s `validate()` returns the time-step **delta** on success —
 * which is `0` for a code in the current window — and `null` on failure. `0` is
 * falsy, so `if (totp.validate(...))` silently rejects most valid codes. Every
 * check in this file compares against `null` explicitly.
 */

const ISSUER = "Tareq and Co";
const DIGITS = 6;
const PERIOD_SECONDS = 30;

/**
 * ±1 step (±30s) of clock drift. Wider windows meaningfully enlarge the
 * brute-force surface; narrower ones punish users with slightly wrong clocks.
 */
const WINDOW = 1;

function totpFor(secretBase32: string, label: string): TOTP {
  return new TOTP({
    issuer: ISSUER,
    label,
    algorithm: "SHA1", // Required by every mainstream authenticator app.
    digits: DIGITS,
    period: PERIOD_SECONDS,
    secret: Secret.fromBase32(secretBase32),
  });
}

/** 160 bits, per RFC 4226 §4 R6. Store encrypted at rest in production. */
export function generateTotpSecret(): string {
  return new Secret({ size: 20 }).base32;
}

/** The `otpauth://` URI an authenticator app consumes as a QR code. */
export function totpEnrolmentUri(secretBase32: string, accountLabel: string): string {
  return totpFor(secretBase32, accountLabel).toString();
}

/**
 * Verify a submitted code. Returns a plain boolean so a falsy `0` delta can
 * never be mistaken for failure by a caller.
 *
 * NOTE: this does not provide replay protection on its own. A code stays valid
 * for its whole window, so the caller must also record the last accepted
 * time-step per user and refuse to accept the same one twice.
 */
export function verifyTotp(
  secretBase32: string,
  token: string,
  accountLabel = "admin",
): boolean {
  const cleaned = token.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(cleaned)) return false;

  try {
    const delta = totpFor(secretBase32, accountLabel).validate({
      token: cleaned,
      window: WINDOW,
    });
    return delta !== null; // `0` means "valid, current window".
  } catch {
    return false;
  }
}

/** The time-step a code belongs to, for replay protection. `null` if invalid. */
export function totpTimeStep(
  secretBase32: string,
  token: string,
  accountLabel = "admin",
): number | null {
  const cleaned = token.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(cleaned)) return null;
  try {
    const delta = totpFor(secretBase32, accountLabel).validate({
      token: cleaned,
      window: WINDOW,
    });
    if (delta === null) return null;
    return Math.floor(Date.now() / 1000 / PERIOD_SECONDS) + delta;
  } catch {
    return null;
  }
}
