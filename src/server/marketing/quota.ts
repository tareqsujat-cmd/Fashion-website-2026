import { and, eq, gte, sql } from "drizzle-orm";
import type { Db } from "../auth/seed";
import { campaignSends } from "../db/marketing";
import { notifications } from "../db/orders";

/**
 * The daily send budget.
 *
 * Brevo's free tier allows 300 emails a day, and — the part that catches people
 * out — marketing and transactional draw on the SAME allowance. An order
 * confirmation that cannot be sent because a campaign spent the day's credits
 * is a far worse failure than a campaign that waits, so the budget is checked
 * before a campaign launches and the transactional path is never gated on it.
 *
 * The count is of what this application recorded sending, not of what Brevo
 * thinks: an approximation, and deliberately a conservative one. It cannot see
 * mail sent from the Brevo dashboard by hand, so treat the headroom as an upper
 * bound rather than a promise.
 */

export const DEFAULT_DAILY_CAP = 300;

export function dailyCap(): number {
  const raw = Number(process.env["EMAIL_DAILY_CAP"]);
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : DEFAULT_DAILY_CAP;
}

/** Midnight UTC — the boundary the provider's own counters use. */
export function startOfDayUtc(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export interface SendBudget {
  cap: number;
  usedMarketing: number;
  usedTransactional: number;
  used: number;
  remaining: number;
}

/** What is left of today's allowance, counting both kinds of mail. */
export async function sendBudget(db: Db, now: Date = new Date()): Promise<SendBudget> {
  const since = startOfDayUtc(now);

  const [marketing] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(campaignSends)
    .where(and(eq(campaignSends.status, "sent"), gte(campaignSends.createdAt, since)));

  const [transactional] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(notifications)
    .where(
      and(
        eq(notifications.channel, "email"),
        eq(notifications.status, "sent"),
        gte(notifications.createdAt, since),
      ),
    );

  const cap = dailyCap();
  const usedMarketing = marketing?.n ?? 0;
  const usedTransactional = transactional?.n ?? 0;
  const used = usedMarketing + usedTransactional;

  return {
    cap,
    usedMarketing,
    usedTransactional,
    used,
    remaining: Math.max(0, cap - used),
  };
}

/**
 * How much of the day's allowance a campaign should leave untouched.
 *
 * A storefront that sells while a campaign is going out still owes those buyers
 * a confirmation. Reserving a slice for transactional mail is the difference
 * between "the newsletter went out late" and "nobody got their receipt".
 */
export const TRANSACTIONAL_RESERVE = 50;

export interface BudgetVerdict {
  ok: boolean;
  reason?: string;
  budget: SendBudget;
  /** How many the campaign may send right now. */
  allowance: number;
}

export function judge(budget: SendBudget, audience: number): BudgetVerdict {
  const allowance = Math.max(0, budget.remaining - TRANSACTIONAL_RESERVE);

  if (audience === 0) {
    return { ok: false, reason: "There is nobody to send to yet.", budget, allowance };
  }
  if (allowance <= 0) {
    return {
      ok: false,
      reason: `Today's email allowance is spent (${budget.used} of ${budget.cap}). The rest is held back for order confirmations. Try again after midnight UTC.`,
      budget,
      allowance,
    };
  }
  if (audience > allowance) {
    return {
      ok: false,
      reason: `This campaign needs ${audience} sends but only ${allowance} are safely available today (${budget.used} of ${budget.cap} used, ${TRANSACTIONAL_RESERVE} reserved for order emails). Sending now would deliver to some customers and not others.`,
      budget,
      allowance,
    };
  }
  return { ok: true, budget, allowance };
}
