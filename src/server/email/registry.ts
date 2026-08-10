import { consoleEmailProvider } from "./console";
import { resendProvider } from "./resend";
import { brevoProvider } from "./brevo";
import type { EmailProvider } from "./provider";

/**
 * Which email provider is live.
 *
 * A real provider is used ONLY when EMAIL_USE_REAL_EMAIL=1 is opted in
 * explicitly AND that provider's credentials exist. Otherwise every send goes to
 * the console provider — so tests and local runs can never email a real person
 * or touch the network, and production cannot accidentally ship the fake.
 *
 * Two real providers, because they solve different problems:
 *   · resend — the default. Best deliverability and no branding, but it can only
 *     mail arbitrary customers once a DOMAIN is verified.
 *   · brevo  — the stopgap. Supports single-sender verification, so it can mail
 *     real customers before a domain exists.
 *
 * Pick with EMAIL_PROVIDER="resend" | "brevo". When unset, whichever provider
 * has credentials wins (Brevo first, since it is only ever configured
 * deliberately as the stopgap).
 */
function pick(): EmailProvider | null {
  const hasBrevo = Boolean(process.env["BREVO_API_KEY"]) && Boolean(process.env["EMAIL_FROM"]);
  const hasResend = Boolean(process.env["RESEND_API_KEY"]) && Boolean(process.env["EMAIL_FROM"]);
  const choice = (process.env["EMAIL_PROVIDER"] ?? "").trim().toLowerCase();

  if (choice === "brevo") return hasBrevo ? brevoProvider : null;
  if (choice === "resend") return hasResend ? resendProvider : null;

  // No explicit choice: use whatever is configured.
  if (hasBrevo) return brevoProvider;
  if (hasResend) return resendProvider;
  return null;
}

export function getEmailProvider(): EmailProvider {
  if (process.env["EMAIL_USE_REAL_EMAIL"] !== "1") return consoleEmailProvider;
  return pick() ?? consoleEmailProvider;
}

/** True when a real gateway (not the console stub) will receive the message. */
export function usingRealEmail(): boolean {
  return getEmailProvider() !== consoleEmailProvider;
}
