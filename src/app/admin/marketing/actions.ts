"use server";

import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { requireAdmin } from "@/server/auth/current";
import { ForbiddenError, PERMISSIONS, requirePermission } from "@/server/auth/rbac";
import { writeAudit } from "@/server/audit/log";
import { campaigns } from "@/server/db/marketing";
import { audienceCount, sendCampaign, sendCampaignTest } from "@/server/marketing/send";
import { judge, sendBudget } from "@/server/marketing/quota";

export interface MarketingActionState {
  error?: string;
  success?: string;
}

const SITE_URL = () => process.env["NEXT_PUBLIC_SITE_URL"] || "http://localhost:3000";

const campaignSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    subject: z.string().trim().min(2).max(180),
    preheader: z.string().trim().max(200).optional().or(z.literal("")),
    heading: z.string().trim().min(2).max(180),
    body: z.string().trim().min(10).max(8000),
    ctaLabel: z.string().trim().max(60).optional().or(z.literal("")),
    ctaUrl: z.string().trim().max(500).optional().or(z.literal("")),
  })
  .strict();

export type CampaignInput = z.infer<typeof campaignSchema>;

/** Every action here needs MARKETING_WRITE; this is the single gate. */
async function gate() {
  const { db, principal } = await requireAdmin();
  requirePermission(principal, PERMISSIONS.MARKETING_WRITE);
  return { db, principal };
}

export async function saveCampaign(input: CampaignInput): Promise<MarketingActionState> {
  let ctx;
  try {
    ctx = await gate();
  } catch (err) {
    if (err instanceof ForbiddenError) return { error: "Your role does not permit marketing." };
    throw err;
  }
  const { db, principal } = ctx;

  const parsed = campaignSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "That campaign is not valid." };
  }
  const c = parsed.data;

  const [row] = await db
    .insert(campaigns)
    .values({
      name: c.name,
      subject: c.subject,
      preheader: c.preheader || null,
      heading: c.heading,
      body: c.body,
      ctaLabel: c.ctaLabel || null,
      ctaUrl: c.ctaUrl || null,
      createdBy: principal.adminUserId,
    })
    .returning({ id: campaigns.id });

  await writeAudit(db, {
    actorType: "admin",
    actorId: principal.adminUserId,
    action: "marketing.campaign.created",
    entity: "campaign",
    entityId: row!.id,
    after: { name: c.name, subject: c.subject },
  });

  return { success: `Saved “${c.name}” as a draft.` };
}

export async function sendTest(campaignId: string, to: string): Promise<MarketingActionState> {
  let ctx;
  try {
    ctx = await gate();
  } catch (err) {
    if (err instanceof ForbiddenError) return { error: "Your role does not permit marketing." };
    throw err;
  }
  const { db, principal } = ctx;

  const address = z.email().safeParse(to.trim());
  if (!address.success) return { error: "That does not look like an email address." };

  try {
    await sendCampaignTest(db, campaignId, address.data, SITE_URL());
  } catch (err) {
    return { error: `Could not send the test: ${String(err)}` };
  }

  await writeAudit(db, {
    actorType: "admin",
    actorId: principal.adminUserId,
    action: "marketing.campaign.test_sent",
    entity: "campaign",
    entityId: campaignId,
    after: { to: address.data },
  });

  return { success: `Test sent to ${address.data}.` };
}

/**
 * Send for real.
 *
 * `confirm` must be the exact campaign name. It is not decoration: this is the
 * one action in the admin portal that cannot be undone or recalled, and typing
 * the name is the difference between "I pressed the wrong button" and "I meant
 * this".
 */
export async function launchCampaign(
  campaignId: string,
  confirm: string,
): Promise<MarketingActionState> {
  let ctx;
  try {
    ctx = await gate();
  } catch (err) {
    if (err instanceof ForbiddenError) return { error: "Your role does not permit marketing." };
    throw err;
  }
  const { db, principal } = ctx;

  const [campaign] = await db
    .select({ id: campaigns.id, name: campaigns.name, status: campaigns.status })
    .from(campaigns)
    .where(eq(campaigns.id, campaignId))
    .limit(1);

  if (!campaign) return { error: "That campaign no longer exists." };
  if (campaign.status !== "draft") {
    return { error: `This campaign is already ${campaign.status}. It cannot be sent again.` };
  }
  if (confirm.trim() !== campaign.name) {
    return { error: "Type the campaign name exactly to confirm the send." };
  }

  /* Refuse a send that today's allowance cannot finish. A campaign that stops
     halfway is worse than one that waits: half the list gets "ends tonight"
     and the other half never hears about it, and the failures are indexed by
     nothing an administrator would think to look at. */
  const [budget, audience] = await Promise.all([sendBudget(db), audienceCount(db)]);
  const verdict = judge(budget, audience);
  if (!verdict.ok) return { error: verdict.reason };

  await writeAudit(db, {
    actorType: "admin",
    actorId: principal.adminUserId,
    action: "marketing.campaign.launched",
    entity: "campaign",
    entityId: campaignId,
    after: { name: campaign.name, audience, budgetUsed: budget.used, cap: budget.cap },
  });

  try {
    const report = await sendCampaign(db, campaignId, SITE_URL());
    return {
      success: `Sent to ${report.sent} of ${report.recipients}. ${report.failed} failed, ${report.skipped} already had it.`,
    };
  } catch (err) {
    return { error: `The send stopped: ${String(err)}` };
  }
}

/** Everything the page needs, in one round trip. */
export async function marketingOverview() {
  const { db } = await gate();
  const [list, reach] = await Promise.all([
    db
      .select()
      .from(campaigns)
      .orderBy(desc(campaigns.createdAt))
      .limit(25),
    audienceCount(db),
  ]);
  return { campaigns: list, reach };
}
