/**
 * Marketing rules and rendering — pure, framework-free, and therefore testable
 * without a database or a mail server.
 *
 * The consent predicate below is the single place that decides whether a person
 * may be mailed. Everything else (the audience query, the sender, the admin
 * preview) defers to it, so the rule cannot drift between the count an
 * administrator is shown and the list that actually goes out.
 */

export interface MarketingRecipient {
  id: string;
  email: string | null;
  name: string | null;
  status: "active" | "suspended";
  marketingOptIn: boolean;
  unsubscribedAt: Date | null;
  marketingToken: string;
}

/** A campaign as it is composed and rendered. */
export interface CampaignContent {
  subject: string;
  preheader?: string | null;
  heading: string;
  /** Blank-line separated paragraphs of plain text. Escaped at render time. */
  body: string;
  ctaLabel?: string | null;
  ctaUrl?: string | null;
}

/**
 * May we send marketing to this person?
 *
 * Four conditions, all of which must hold. Written as one function rather than
 * inlined into a SQL `where` so the reason for each is recorded next to it, and
 * so a test can pin the behaviour without a database.
 */
export function mayReceiveMarketing(c: MarketingRecipient): boolean {
  // No address, nothing to send to. Most customers here sign in by phone and
  // never give one, which is a real and expected case, not an error.
  if (!c.email || !c.email.includes("@")) return false;
  // They said yes.
  if (!c.marketingOptIn) return false;
  // ...and have not since said no. Withdrawal always outranks the earlier yes.
  if (c.unsubscribedAt) return false;
  // A suspended account is not a marketing audience.
  if (c.status !== "active") return false;
  return true;
}

/** The greeting name, falling back to something that never reads as a bug. */
export function greetingFor(c: Pick<MarketingRecipient, "name">): string {
  const first = (c.name ?? "").trim().split(/\s+/)[0] ?? "";
  return first.length >= 2 ? first : "there";
}

/** HTML-escape. Campaign copy is authored by an admin, but it is still data. */
export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Only http(s) links survive into a rendered campaign. `javascript:` in an
 * email is inert in every serious client, but a `data:` or unknown scheme in a
 * call-to-action is a phishing shape, and the button is the one thing in the
 * message a reader is being urged to click.
 */
export function safeUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url.trim());
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

const BRAND = "Tareq & Co";
const INK = "#141414";
const MUTED = "#6b6b6b";
const LINE = "#e6e6e6";
const GOLD = "#9c7a3c";

function paragraphs(body: string): string[] {
  return body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export interface RenderedCampaign {
  subject: string;
  html: string;
  text: string;
}

/**
 * Render a campaign for one recipient.
 *
 * `unsubscribeUrl` is required, not optional. A promotional email without a
 * working opt-out breaks the law in most of the world and gets a sending domain
 * classified as spam by Gmail regardless — so the type system refuses to render
 * one. It is also emitted as a `List-Unsubscribe` header by the sender.
 */
export function renderCampaign(
  campaign: CampaignContent,
  recipient: Pick<MarketingRecipient, "name">,
  unsubscribeUrl: string,
): RenderedCampaign {
  const hello = greetingFor(recipient);
  const paras = paragraphs(campaign.body);
  const cta = safeUrl(campaign.ctaUrl);
  const ctaLabel = (campaign.ctaLabel ?? "").trim() || "Visit the shop";

  const bodyHtml = paras
    .map(
      (p) =>
        `<p style="margin:0 0 14px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.7;color:${INK};">${escapeHtml(
          p,
        )}</p>`,
    )
    .join("");

  const ctaHtml = cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 6px;">
         <tr><td style="background:${INK};border-radius:999px;">
           <a href="${escapeHtml(cta)}" style="display:inline-block;padding:12px 26px;font-family:Arial,Helvetica,sans-serif;font-size:13px;letter-spacing:1.5px;text-transform:uppercase;color:#ffffff;text-decoration:none;">${escapeHtml(
             ctaLabel,
           )}</a>
         </td></tr>
       </table>`
    : "";

  /* Hidden preheader: the grey line a client shows after the subject. Without
     it, mail apps preview the first words of the markup instead. */
  const preheader = (campaign.preheader ?? "").trim();
  const preheaderHtml = preheader
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>`
    : "";

  const html = `<!doctype html>
<html lang="en">
<body style="margin:0;padding:0;background:#f4f2ee;">
  ${preheaderHtml}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2ee;padding:32px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border:1px solid ${LINE};border-radius:14px;overflow:hidden;">
        <tr><td style="padding:28px 32px 8px;">
          <div style="font-family:Georgia,'Times New Roman',serif;font-size:20px;letter-spacing:2px;color:${INK};text-transform:uppercase;">${BRAND}</div>
          <div style="height:2px;width:40px;background:${GOLD};margin-top:10px;"></div>
        </td></tr>
        <tr><td style="padding:20px 32px 4px;">
          <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:400;font-size:24px;line-height:1.25;color:${INK};">${escapeHtml(
            campaign.heading,
          )}</h1>
          <p style="margin:14px 0 18px;font-family:Arial,Helvetica,sans-serif;font-size:15px;color:${MUTED};">Hello ${escapeHtml(
            hello,
          )},</p>
          ${bodyHtml}
          ${ctaHtml}
        </td></tr>
        <tr><td style="padding:18px 32px;background:#faf8f4;border-top:1px solid ${LINE};">
          <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:${MUTED};">
            ${BRAND} · Dhaka, Bangladesh<br>
            You are receiving this because you asked us to keep you posted.<br>
            <a href="${escapeHtml(unsubscribeUrl)}" style="color:${MUTED};">Unsubscribe</a> — one click, no questions.
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const text = [
    BRAND.toUpperCase(),
    "",
    campaign.heading,
    "",
    `Hello ${hello},`,
    "",
    // Joined with a blank line, not spread: spreading puts each paragraph on
    // its own line and the whole message reads as one run-on block in any
    // client that shows the text part.
    paras.join("\n\n"),
    ...(cta ? ["", `${ctaLabel}: ${cta}`] : []),
    "",
    "—",
    "You are receiving this because you asked us to keep you posted.",
    `Unsubscribe: ${unsubscribeUrl}`,
  ].join("\n");

  return { subject: campaign.subject, html, text };
}

/** The visible opt-out link, for the footer of a campaign. Renders a page. */
export function unsubscribeUrl(siteUrl: string, token: string): string {
  const base = siteUrl.replace(/\/+$/, "");
  return `${base}/unsubscribe/${encodeURIComponent(token)}`;
}

/**
 * The `List-Unsubscribe` header target — a POST endpoint, per RFC 8058, which
 * is what mail clients hit for their own one-click button. It must not be the
 * page above: a POST to a page is a 405, and a client that gets one stops
 * offering the button.
 */
export function unsubscribePostUrl(siteUrl: string, token: string): string {
  const base = siteUrl.replace(/\/+$/, "");
  return `${base}/api/unsubscribe/${encodeURIComponent(token)}`;
}
