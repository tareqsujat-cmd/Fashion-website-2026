import { codProvider } from "./cod";
import { fakeProvider } from "./fake";
import { PaymentError, type PaymentProvider } from "./provider";
import { sslcommerzProvider } from "./sslcommerz";
import type { PaymentMethod } from "./types";

/**
 * Which concrete provider answers for each method.
 *
 * The online method (`sslcommerz`) resolves to the FAKE provider unless real
 * credentials are present. That is deliberate: tests, CI, and local runs get a
 * working, signed, in-process gateway; only an environment that actually has
 * SSLCommerz store credentials reaches the real, still-unverified client. So no
 * test can accidentally depend on the network, and production can't accidentally
 * ship the fake.
 */
function onlineProvider(): PaymentProvider {
  const hasRealCreds =
    Boolean(process.env["SSLCOMMERZ_STORE_ID"]) &&
    Boolean(process.env["SSLCOMMERZ_STORE_PASSWD"]) &&
    process.env["PAYMENTS_USE_REAL_GATEWAY"] === "1";
  return hasRealCreds ? sslcommerzProvider : fakeProvider;
}

export function getProvider(method: PaymentMethod): PaymentProvider {
  switch (method) {
    case "cod":
      return codProvider;
    case "sslcommerz":
      return onlineProvider();
    case "bkash":
    case "bank_transfer":
      throw new PaymentError(
        "not_supported",
        `Payment method "${method}" is not implemented yet.`,
      );
    default: {
      const _exhaustive: never = method;
      throw new PaymentError("not_supported", `Unknown method ${_exhaustive}.`);
    }
  }
}

/** True when this environment will talk to the real, unverified SSLCommerz API. */
export function usingRealGateway(): boolean {
  return onlineProvider() === sslcommerzProvider;
}
