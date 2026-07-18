import { bulkSmsBdProvider } from "./bulksmsbd";
import { consoleSmsProvider } from "./console";
import type { SmsProvider } from "./provider";

/**
 * Which SMS provider is live.
 *
 * The real BulkSMSBD client is used only when an API key and sender id are set
 * AND SMS_USE_REAL_SMS=1 is opted in explicitly. Otherwise every send goes to
 * the console provider — so tests and local runs can never text a real phone or
 * touch the network, and production cannot accidentally ship the fake.
 */
export function getSmsProvider(): SmsProvider {
  const hasRealCreds =
    Boolean(process.env["SMS_API_KEY"]) &&
    Boolean(process.env["SMS_SENDER_ID"]) &&
    process.env["SMS_USE_REAL_SMS"] === "1";
  return hasRealCreds ? bulkSmsBdProvider : consoleSmsProvider;
}

export function usingRealSms(): boolean {
  return getSmsProvider() === bulkSmsBdProvider;
}
