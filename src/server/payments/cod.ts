import type { PaymentProvider } from "./provider";

/**
 * Cash on delivery.
 *
 * The degenerate provider: no redirect, no settlement, no signature. Money
 * appears when the courier hands over the parcel, which the order state machine
 * models as the `deliver` → `collected` transition — not anything this file
 * does. It exists so the checkout layer can treat every payment method through
 * one interface instead of special-casing COD.
 */
export const codProvider: PaymentProvider = {
  method: "cod",
  timing: "postpaid",
  // No initiate / parseCallback: postpaid never redirects or settles online.
};
