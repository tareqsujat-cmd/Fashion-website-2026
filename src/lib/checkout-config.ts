/**
 * Whether checkout demands a phone OTP.
 *
 * Normally yes, and that is the default in every direction: the variable has to
 * say "0" explicitly to turn verification off, so a typo, a missing value or a
 * fresh environment all land on the safe side.
 *
 * It exists for one situation — an SMS gateway that is not live yet. Without a
 * gateway the code never arrives, so the gate rejects every real customer and
 * the storefront cannot take a single order. Turning it off trades phone proof
 * for the confirmation call the business already makes before dispatch: an
 * unverified order still enters `pending_verification`, is marked as such in
 * its timeline, and no garment leaves until a human has spoken to the buyer.
 *
 * `NEXT_PUBLIC_` on purpose. The form and the server must never disagree about
 * whether a code is expected, and one variable read by both is the only way to
 * guarantee that. It is not a security control: the real gate is in
 * `placeOrder`, which reads this same value on the server, so a browser that
 * lies about it changes nothing.
 *
 * Turn verification back on by setting it to 1 (or removing it) the moment
 * SMS_SENDER_ID and SMS_USE_REAL_SMS are live.
 */
export function checkoutRequiresOtp(): boolean {
  return process.env.NEXT_PUBLIC_CHECKOUT_REQUIRE_OTP !== "0";
}

/** Shown on an order whose phone was never proven, so nobody ships it blind. */
export const UNVERIFIED_PHONE_NOTE =
  "Phone NOT verified (SMS gateway offline). Confirm the number by phone before dispatch.";
