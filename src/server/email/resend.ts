/**
 * ⚠️ QUARANTINED — UNVERIFIED CODE ⚠️
 *
 * The real Resend client. It has NEVER been run against Resend, because this
 * environment has no API key and no network egress. Treat it as a best-effort
 * transcription of the documented HTTP API, not something proven.
 *
 * What IS proven (by the console provider and the notification tests) is
 * everything around it: that email is dispatched only when the customer gave an
 * address, that a failure is recorded and never breaks an order, and that the
 * same event is never emailed twice. Swapping this in for the console provider
 * changes only send().
 *
 * Docs: https://resend.com/docs/api-reference/emails/send-email
 * POST https://api.resend.com/emails  →  201 with { id } on success.
 */

import { EmailError, type EmailMessage, type EmailProvider, type EmailResult } from "./provider";

interface ResendConfig {
  apiKey: string;
  from: string;
  baseUrl: string;
}

function loadConfig(): ResendConfig {
  const apiKey = process.env["RESEND_API_KEY"];
  // e.g. "Tareq & Co <orders@yourdomain.com>" — the domain MUST be verified in
  // Resend (SPF/DKIM), which is why email is blocked until a domain exists.
  const from = process.env["EMAIL_FROM"];
  const baseUrl = process.env["EMAIL_BASE_URL"] || "https://api.resend.com";
  if (!apiKey || !from) {
    throw new EmailError(
      "unavailable",
      "Email is not configured (RESEND_API_KEY / EMAIL_FROM). This provider is unverified and disabled until credentials exist.",
    );
  }
  return { apiKey, from, baseUrl };
}

export const resendProvider: EmailProvider = {
  name: "resend",
  async send(message: EmailMessage): Promise<EmailResult> {
    const cfg = loadConfig();

    // Bounded — a hung email API must not hang a caller forever. (The caller
    // never blocks an order on this, but a request must still terminate.)
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    let res: Response;
    try {
      res = await fetch(`${cfg.baseUrl}/emails`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: cfg.from,
          to: [message.to],
          subject: message.subject,
          html: message.html,
          text: message.text,
          // Bulk mail only. `List-Unsubscribe-Post` is what makes Gmail render
          // its own one-click Unsubscribe next to the sender name.
          ...(message.listUnsubscribe
            ? {
                headers: {
                  "List-Unsubscribe": `<${message.listUnsubscribe}>`,
                  "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
                },
              }
            : {}),
        }),
        signal: controller.signal,
      });
    } catch {
      throw new EmailError("unavailable", "Email API did not respond.");
    } finally {
      clearTimeout(timer);
    }

    if (res.status === 401 || res.status === 403) {
      throw new EmailError("rejected", "Email API rejected the API key.");
    }
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new EmailError(
        res.status >= 500 ? "unavailable" : "rejected",
        `Email API HTTP ${res.status}${detail ? `: ${detail.slice(0, 200)}` : "."}`,
      );
    }

    const json = (await res.json().catch(() => ({}))) as { id?: string };
    return { providerRef: json.id ?? null };
  },
};
