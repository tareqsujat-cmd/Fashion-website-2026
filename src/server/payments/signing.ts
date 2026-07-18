import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * HMAC signing for the FAKE gateway only.
 *
 * The fake provider stands in for a real gateway during tests and local runs. A
 * real gateway proves a callback is genuine with a shared secret; we imitate
 * that exactly rather than trusting an unsigned redirect, so the callback-
 * verification code path we ship is the same one a real gateway exercises.
 *
 * This is NOT SSLCommerz's scheme — that one hashes a specific field set with
 * the store password and is implemented separately in ./sslcommerz.ts.
 */

function secret(): string {
  const s = process.env["PAYMENTS_SIGNING_SECRET"];
  if (!s || s.length < 16) {
    throw new Error(
      "PAYMENTS_SIGNING_SECRET is missing or too short (need >=16 chars).",
    );
  }
  return s;
}

/** Canonical string signed for a fake callback. Order of fields is fixed. */
function canonical(f: {
  orderNumber: string;
  outcome: string;
  amountMinor: number;
  gatewayRef: string;
}): string {
  return `${f.orderNumber}|${f.outcome}|${f.amountMinor}|${f.gatewayRef}`;
}

export function signFakeCallback(f: {
  orderNumber: string;
  outcome: string;
  amountMinor: number;
  gatewayRef: string;
}): string {
  return createHmac("sha256", secret()).update(canonical(f)).digest("hex");
}

/** Constant-time check. Returns false on any malformed input rather than throwing. */
export function verifyFakeSignature(
  f: { orderNumber: string; outcome: string; amountMinor: number; gatewayRef: string },
  signature: string,
): boolean {
  const expected = signFakeCallback(f);
  if (typeof signature !== "string" || signature.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}
