/**
 * ⚠️ QUARANTINED — UNVERIFIED CODE ⚠️
 *
 * The real Brevo (ex-Sendinblue) client. It has NEVER been run against Brevo,
 * because this environment has no API key. Treat it as a best-effort
 * transcription of the documented HTTP API, not something proven.
 *
 * WHY BREVO EXISTS ALONGSIDE RESEND
 * Resend — like most senders — will only deliver to arbitrary recipients from a
 * DOMAIN you have verified (SPF/DKIM). Until a domain exists, it can reach only
 * the account owner. Brevo additionally supports *single sender verification*:
 * verify one address you already own (a Gmail, say) and you may mail real
 * customers immediately. That is the only reason to prefer it here, and the
 * trade is real: lower deliverability than a domain, and the free plan may stamp
 * Brevo branding on the message. When a domain lands, switch back to Resend by
 * flipping EMAIL_PROVIDER — no other code changes.
 *
 * Docs: https://developers.brevo.com — POST /v3/smtp/email → 201 { messageId }.
 */

import { EmailError, type EmailMessage, type EmailProvider, type EmailResult } from "./provider";

interface BrevoConfig {
  apiKey: string;
  senderName: string;
  senderEmail: string;
  baseUrl: string;
}

/**
 * EMAIL_FROM is written the way every other provider wants it — `Name <addr>` —
 * but Brevo wants the two halves separately. Accepts a bare address too.
 */
export function parseFrom(from: string): { name: string; email: string } | null {
  const withName = /^\s*(.*?)\s*<\s*([^>\s]+@[^>\s]+)\s*>\s*$/.exec(from);
  if (withName) {
    const name = withName[1]!.replace(/^["']|["']$/g, "").trim();
    return { name: name || "Tareq & Co", email: withName[2]! };
  }
  const bare = from.trim();
  if (/^[^\s@]+@[^\s@]+$/.test(bare)) return { name: "Tareq & Co", email: bare };
  return null;
}

function loadConfig(): BrevoConfig {
  const apiKey = process.env["BREVO_API_KEY"];
  // Must be an address verified in Brevo (Senders → verified sender), otherwise
  // every send is rejected.
  const from = process.env["EMAIL_FROM"];
  const baseUrl = process.env["EMAIL_BASE_URL"] || "https://api.brevo.com/v3";
  if (!apiKey || !from) {
    throw new EmailError(
      "unavailable",
      "Email is not configured (BREVO_API_KEY / EMAIL_FROM). This provider is unverified and disabled until credentials exist.",
    );
  }
  const sender = parseFrom(from);
  if (!sender) {
    throw new EmailError(
      "unavailable",
      `EMAIL_FROM is not a usable address: ${from}. Expected "Name <address@example.com>".`,
    );
  }
  return { apiKey, senderName: sender.name, senderEmail: sender.email, baseUrl };
}

export const brevoProvider: EmailProvider = {
  name: "brevo",
  async send(message: EmailMessage): Promise<EmailResult> {
    const cfg = loadConfig();

    // Bounded — a hung email API must not hang a caller forever.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    let res: Response;
    try {
      res = await fetch(`${cfg.baseUrl}/smtp/email`, {
        method: "POST",
        headers: {
          "api-key": cfg.apiKey,
          "Content-Type": "application/json",
          accept: "application/json",
        },
        body: JSON.stringify({
          sender: { name: cfg.senderName, email: cfg.senderEmail },
          to: [{ email: message.to }],
          subject: message.subject,
          htmlContent: message.html,
          textContent: message.text,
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
      throw new EmailError("rejected", "Brevo rejected the API key.");
    }
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new EmailError(
        res.status >= 500 ? "unavailable" : "rejected",
        `Brevo HTTP ${res.status}${detail ? `: ${detail.slice(0, 200)}` : "."}`,
      );
    }

    const json = (await res.json().catch(() => ({}))) as { messageId?: string };
    return { providerRef: json.messageId ?? null };
  },
};
