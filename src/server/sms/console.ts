import type { SmsProvider, SmsResult } from "./provider";

/**
 * The dev/test SMS provider: it doesn't send anything, it logs.
 *
 * Used everywhere real credentials are absent, so no test can hit the network
 * and a local run can still see the code it would have texted. Silent under test
 * (NODE_ENV=test) so the suite output stays clean.
 */
export const consoleSmsProvider: SmsProvider = {
  name: "console",
  async send(to: string, message: string): Promise<SmsResult> {
    if (process.env["NODE_ENV"] !== "test") {
      console.warn(`[sms:console] → ${to}: ${message}`);
    }
    return { providerRef: null };
  },
};
