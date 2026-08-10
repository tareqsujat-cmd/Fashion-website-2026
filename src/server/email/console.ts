import type { EmailMessage, EmailProvider, EmailResult } from "./provider";

/**
 * The dev/test email provider: it doesn't send anything, it logs.
 *
 * Used everywhere real credentials are absent, so no test can hit the network
 * and a local run can still see what it would have emailed. Silent under test
 * (NODE_ENV=test) so the suite output stays clean.
 */
export const consoleEmailProvider: EmailProvider = {
  name: "console",
  async send(message: EmailMessage): Promise<EmailResult> {
    if (process.env["NODE_ENV"] !== "test") {
      console.warn(`[email:console] → ${message.to}: ${message.subject}`);
    }
    return { providerRef: null };
  },
};
