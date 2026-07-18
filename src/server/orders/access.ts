import { randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Who may view an order's confirmation page.
 *
 * Order NUMBERS are sequential and guessable, so the number alone must never be
 * a key to a stranger's name, phone and address. Access is granted only to:
 *   1. the signed-in customer who owns the order (by account id), or
 *   2. the signed-in customer whose verified phone matches the order, or
 *   3. anyone holding the order's unguessable capability token (the guest link).
 *
 * Everything else is a 404 — indistinguishable from a non-existent order, so the
 * page never confirms that a guessed number is real.
 */

export function newOrderAccessToken(): string {
  return randomBytes(24).toString("base64url"); // 192 bits, URL-safe
}

function constantTimeEquals(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

export function canViewOrder(
  order: { customerId: string | null; customerPhone: string; accessToken: string | null },
  viewer: { customerId?: string | null; customerPhone?: string | null; token?: string | null },
): boolean {
  if (viewer.customerId && order.customerId && order.customerId === viewer.customerId) {
    return true;
  }
  if (viewer.customerPhone && order.customerPhone === viewer.customerPhone) {
    return true;
  }
  if (viewer.token && order.accessToken && constantTimeEquals(viewer.token, order.accessToken)) {
    return true;
  }
  return false;
}
