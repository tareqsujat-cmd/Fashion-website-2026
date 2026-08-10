import { and, eq, isNull, sql } from "drizzle-orm";
import type { Db } from "../auth/seed";
import { customers } from "../db/schema";
import { campaigns, campaignSends } from "../db/marketing";
import { getEmailProvider } from "../email/registry";
import { EmailError } from "../email/provider";
import {
  mayReceiveMarketing,
  renderCampaign,
  unsubscribePostUrl,
  unsubscribeUrl,
  type CampaignContent,
  type MarketingRecipient,
} from "@/lib/marketing";

/**
 * Sending a campaign.
 *
 * Three properties this is built to guarantee, in order of how much they matter:
 *
 *  1. NOBODY IS MAILED WHO DID NOT ASK. The audience query filters on consent,
 *     and then every row is checked again in JavaScript through the same
 *     predicate the admin preview uses. Belt and braces on purpose: a mistake
 *     here is not a bug report, it is a complaint to a regulator.
 *
 *  2. NOBODY IS MAILED TWICE. A unique index on (campaign_id, recipient) is the
 *     real guard. The insert happens BEFORE the send, so a crash mid-campaign
 *     leaves a row that the resumed run collides with and skips, rather than a
 *     silent gap that a re-run fills by mailing everyone again.
 *
 *  3. ONE BAD ADDRESS DOES NOT STOP THE CAMPAIGN. Every failure is recorded
 *     against its recipient and the loop continues.
 *
 * Throughput is deliberately modest. Brevo and Resend both rate-limit, and a
 * storefront list is small; a slow, complete send beats a fast, half-finished
 * one that nobody can reason about.
 */

const BATCH = 20;
/** Pause between batches. Keeps well inside every free-tier rate limit. */
const PAUSE_MS = 1_000;

export interface SendReport {
  recipients: number;
  sent: number;
  failed: number;
  skipped: number;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * The audience: every customer who may currently be marketed to.
 *
 * Filtered in SQL for the obvious reasons and then again in memory by
 * `mayReceiveMarketing`, which is the authority.
 */
export async function resolveAudience(db: Db): Promise<MarketingRecipient[]> {
  const rows = await db
    .select({
      id: customers.id,
      email: customers.email,
      name: customers.name,
      status: customers.status,
      marketingOptIn: customers.marketingOptIn,
      unsubscribedAt: customers.unsubscribedAt,
      marketingToken: customers.marketingToken,
    })
    .from(customers)
    .where(
      and(
        eq(customers.marketingOptIn, true),
        isNull(customers.unsubscribedAt),
        eq(customers.status, "active"),
        sql`${customers.email} is not null`,
      ),
    );

  return (rows as MarketingRecipient[]).filter(mayReceiveMarketing);
}

/** How many people a campaign would reach right now. */
export async function audienceCount(db: Db): Promise<number> {
  return (await resolveAudience(db)).length;
}

/**
 * Send one campaign to the whole current audience.
 *
 * Not a transaction, and it must not be: a campaign is dozens of independent
 * side effects in the outside world, and holding a database transaction open
 * across them would neither make them atomic nor let a partial run be resumed.
 */
export async function sendCampaign(
  db: Db,
  campaignId: string,
  siteUrl: string,
  now: Date = new Date(),
): Promise<SendReport> {
  const [campaign] = await db
    .select()
    .from(campaigns)
    .where(eq(campaigns.id, campaignId))
    .limit(1);

  if (!campaign) throw new Error("campaign not found");
  if (campaign.status === "sending") throw new Error("this campaign is already sending");
  if (campaign.status === "sent") throw new Error("this campaign has already been sent");

  const audience = await resolveAudience(db);

  await db
    .update(campaigns)
    .set({
      status: "sending",
      startedAt: now,
      updatedAt: now,
      recipientCount: audience.length,
    })
    .where(eq(campaigns.id, campaignId));

  const content: CampaignContent = {
    subject: campaign.subject,
    preheader: campaign.preheader,
    heading: campaign.heading,
    body: campaign.body,
    ctaLabel: campaign.ctaLabel,
    ctaUrl: campaign.ctaUrl,
  };

  const provider = getEmailProvider();
  const report: SendReport = { recipients: audience.length, sent: 0, failed: 0, skipped: 0 };

  for (let i = 0; i < audience.length; i += BATCH) {
    const batch = audience.slice(i, i + BATCH);

    for (const person of batch) {
      const to = person.email!;

      /* Claim this recipient FIRST. If the row already exists — a resumed run,
         a double-clicked button, two admins at once — the insert does nothing
         and we skip, because someone already has this email. */
      const claimed = await db
        .insert(campaignSends)
        .values({
          campaignId,
          customerId: person.id,
          recipient: to,
          status: "sending",
        })
        .onConflictDoNothing({ target: [campaignSends.campaignId, campaignSends.recipient] })
        .returning({ id: campaignSends.id });

      if (claimed.length === 0) {
        report.skipped++;
        continue;
      }
      const sendId = claimed[0]!.id;

      const link = unsubscribeUrl(siteUrl, person.marketingToken);
      const rendered = renderCampaign(content, person, link);

      try {
        const res = await provider.send({
          to,
          subject: rendered.subject,
          html: rendered.html,
          text: rendered.text,
          // The header wants the POST endpoint, not the page. Gmail and Yahoo
          // demote bulk senders that omit this.
          listUnsubscribe: unsubscribePostUrl(siteUrl, person.marketingToken),
        });
        await db
          .update(campaignSends)
          .set({ status: "sent", providerRef: res.providerRef })
          .where(eq(campaignSends.id, sendId));
        report.sent++;
      } catch (err) {
        const message =
          err instanceof EmailError ? `${err.code}: ${err.message}` : String(err);
        await db
          .update(campaignSends)
          .set({ status: "failed", error: message.slice(0, 500) })
          .where(eq(campaignSends.id, sendId));
        report.failed++;
      }
    }

    await db
      .update(campaigns)
      .set({ sentCount: report.sent, failedCount: report.failed, updatedAt: new Date() })
      .where(eq(campaigns.id, campaignId));

    if (i + BATCH < audience.length) await sleep(PAUSE_MS);
  }

  await db
    .update(campaigns)
    .set({
      // "sent" even with some failures: the campaign ran. Per-recipient errors
      // live in campaign_sends, which is where you would look for them.
      status: report.sent > 0 || report.recipients === 0 ? "sent" : "failed",
      sentAt: new Date(),
      updatedAt: new Date(),
      sentCount: report.sent,
      failedCount: report.failed,
    })
    .where(eq(campaigns.id, campaignId));

  return report;
}

/**
 * Send one copy to a single address, for the admin to check before committing.
 * Deliberately does NOT touch campaign_sends: a test is not a delivery, and
 * recording it would make the real send skip that address later.
 */
export async function sendCampaignTest(
  db: Db,
  campaignId: string,
  to: string,
  siteUrl: string,
): Promise<void> {
  const [campaign] = await db
    .select()
    .from(campaigns)
    .where(eq(campaigns.id, campaignId))
    .limit(1);
  if (!campaign) throw new Error("campaign not found");

  const rendered = renderCampaign(
    {
      subject: `[TEST] ${campaign.subject}`,
      preheader: campaign.preheader,
      heading: campaign.heading,
      body: campaign.body,
      ctaLabel: campaign.ctaLabel,
      ctaUrl: campaign.ctaUrl,
    },
    { name: "there" },
    unsubscribeUrl(siteUrl, "preview-token"),
  );

  await getEmailProvider().send({
    to,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
  });
}

/**
 * Honour an unsubscribe. Idempotent, and never reveals whether a token existed
 * — the page says the same thing either way, so the endpoint cannot be used to
 * test whether an address is on the list.
 */
export async function unsubscribeByToken(
  db: Db,
  token: string,
  now: Date = new Date(),
): Promise<void> {
  if (!token) return;
  await db
    .update(customers)
    .set({ marketingOptIn: false, unsubscribedAt: now, updatedAt: now })
    .where(and(eq(customers.marketingToken, token), isNull(customers.unsubscribedAt)));
}
