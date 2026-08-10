import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { createTestDb } from "../db/testing";
import type { TestDb } from "../db/testing";
import { customers } from "../db/schema";
import { campaigns, campaignSends } from "../db/marketing";
import { consoleEmailProvider } from "../email/console";
import { EmailError } from "../email/provider";
import {
  audienceCount,
  resolveAudience,
  sendCampaign,
  unsubscribeByToken,
} from "./send";

/**
 * Campaign sending.
 *
 * The negative behaviour is what matters: nobody is mailed who did not ask,
 * nobody is mailed twice, and one bad address does not stop the rest.
 */

let ctx: TestDb;
const SITE = "https://shop.example";

async function addCustomer(over: {
  phone: string;
  email?: string | null;
  name?: string;
  optIn?: boolean;
  unsubscribed?: boolean;
  suspended?: boolean;
}) {
  const [row] = await ctx.db
    .insert(customers)
    .values({
      phone: over.phone,
      email: over.email === undefined ? `${over.phone}@example.com` : over.email,
      name: over.name ?? "Buyer",
      marketingOptIn: over.optIn ?? true,
      unsubscribedAt: over.unsubscribed ? new Date() : null,
      status: over.suspended ? "suspended" : "active",
    })
    .returning({ id: customers.id, token: customers.marketingToken });
  return row!;
}

async function newCampaign(name = "Eid drop") {
  const [row] = await ctx.db
    .insert(campaigns)
    .values({
      name,
      subject: "The Eid edit",
      heading: "The Eid edit",
      body: "Twelve pieces, cut for the season.",
    })
    .returning({ id: campaigns.id });
  return row!.id;
}

beforeAll(async () => {
  ctx = await createTestDb();
}, 120_000);

afterAll(async () => {
  await ctx.close();
});

beforeEach(async () => {
  vi.restoreAllMocks();
  await ctx.db.delete(campaignSends);
  await ctx.db.delete(campaigns);
  await ctx.db.delete(customers);
});

/* ══ Audience ════════════════════════════════════════════════════════════ */

describe("🔒 the audience is only people who asked", () => {
  it("includes an opted-in customer with an address", async () => {
    await addCustomer({ phone: "01711111111" });
    expect(await audienceCount(ctx.db)).toBe(1);
  });

  it("excludes everyone who did not opt in, unsubscribed, or is suspended", async () => {
    await addCustomer({ phone: "01711111111", optIn: false });
    await addCustomer({ phone: "01722222222", unsubscribed: true });
    await addCustomer({ phone: "01733333333", suspended: true });
    await addCustomer({ phone: "01744444444", email: null });
    expect(await audienceCount(ctx.db)).toBe(0);
  });

  it("counts exactly the people it would mail", async () => {
    await addCustomer({ phone: "01711111111" });
    await addCustomer({ phone: "01722222222" });
    await addCustomer({ phone: "01733333333", optIn: false });
    const list = await resolveAudience(ctx.db);
    expect(list).toHaveLength(2);
    expect(await audienceCount(ctx.db)).toBe(list.length);
  });
});

/* ══ Sending ═════════════════════════════════════════════════════════════ */

describe("sending a campaign", () => {
  it("mails everyone in the audience once and records each", async () => {
    const spy = vi.spyOn(consoleEmailProvider, "send");
    await addCustomer({ phone: "01711111111" });
    await addCustomer({ phone: "01722222222" });
    const id = await newCampaign();

    const report = await sendCampaign(ctx.db, id, SITE);

    expect(report).toMatchObject({ recipients: 2, sent: 2, failed: 0, skipped: 0 });
    expect(spy).toHaveBeenCalledTimes(2);

    const rows = await ctx.db.select().from(campaignSends).where(eq(campaignSends.campaignId, id));
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.status === "sent")).toBe(true);
  });

  it("puts a working one-click unsubscribe header on every message", async () => {
    const spy = vi.spyOn(consoleEmailProvider, "send");
    const person = await addCustomer({ phone: "01711111111" });
    await sendCampaign(ctx.db, await newCampaign(), SITE);

    const msg = spy.mock.calls[0]![0];
    expect(msg.listUnsubscribe).toBe(`${SITE}/api/unsubscribe/${person.token}`);
    expect(msg.html).toContain(`${SITE}/unsubscribe/${person.token}`);
  });

  it("🔒 REFUSES to send the same campaign twice", async () => {
    await addCustomer({ phone: "01711111111" });
    const id = await newCampaign();
    await sendCampaign(ctx.db, id, SITE);
    await expect(sendCampaign(ctx.db, id, SITE)).rejects.toThrow(/already been sent/);
  });

  it("🔒 never mails the same address twice, even across a resumed run", async () => {
    await addCustomer({ phone: "01711111111" });
    const id = await newCampaign();
    await sendCampaign(ctx.db, id, SITE);

    // Force it back to draft, as a crash-then-resume would leave it, and run
    // again. The claim rows must make every recipient a skip.
    await ctx.db.update(campaigns).set({ status: "draft" }).where(eq(campaigns.id, id));
    const spy = vi.spyOn(consoleEmailProvider, "send");
    const second = await sendCampaign(ctx.db, id, SITE);

    expect(second.skipped).toBe(1);
    expect(second.sent).toBe(0);
    expect(spy).not.toHaveBeenCalled();
  });

  it("keeps going when one address fails, and records why", async () => {
    let call = 0;
    vi.spyOn(consoleEmailProvider, "send").mockImplementation(async () => {
      call++;
      if (call === 1) throw new EmailError("rejected", "mailbox full");
      return { providerRef: "ok" };
    });

    await addCustomer({ phone: "01711111111" });
    await addCustomer({ phone: "01722222222" });
    const id = await newCampaign();

    const report = await sendCampaign(ctx.db, id, SITE);
    expect(report.sent).toBe(1);
    expect(report.failed).toBe(1);

    const rows = await ctx.db.select().from(campaignSends).where(eq(campaignSends.campaignId, id));
    const failed = rows.find((r) => r.status === "failed");
    expect(failed?.error).toContain("mailbox full");

    // The campaign still counts as sent: it ran. The detail is per-recipient.
    const [c] = await ctx.db.select().from(campaigns).where(eq(campaigns.id, id));
    expect(c!.status).toBe("sent");
    expect(c!.failedCount).toBe(1);
  });

  it("handles an empty audience without drama", async () => {
    const id = await newCampaign();
    const report = await sendCampaign(ctx.db, id, SITE);
    expect(report).toMatchObject({ recipients: 0, sent: 0, failed: 0 });
    const [c] = await ctx.db.select().from(campaigns).where(eq(campaigns.id, id));
    expect(c!.status).toBe("sent");
  });

  it("🔒 does not mail someone who unsubscribed after the draft was written", async () => {
    const stays = await addCustomer({ phone: "01711111111" });
    const leaves = await addCustomer({ phone: "01722222222" });
    const id = await newCampaign();

    await unsubscribeByToken(ctx.db, leaves.token);

    const spy = vi.spyOn(consoleEmailProvider, "send");
    const report = await sendCampaign(ctx.db, id, SITE);

    expect(report.recipients).toBe(1);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0]![0].to).toBe("01711111111@example.com");
    expect(stays.id).toBeTruthy();
  });
});

/* ══ Unsubscribe ═════════════════════════════════════════════════════════ */

describe("unsubscribing", () => {
  it("clears consent and stamps the moment", async () => {
    const p = await addCustomer({ phone: "01711111111" });
    await unsubscribeByToken(ctx.db, p.token);

    const [row] = await ctx.db.select().from(customers).where(eq(customers.id, p.id));
    expect(row!.marketingOptIn).toBe(false);
    expect(row!.unsubscribedAt).toBeInstanceOf(Date);
  });

  it("is idempotent — a mail client may call it more than once", async () => {
    const p = await addCustomer({ phone: "01711111111" });
    await unsubscribeByToken(ctx.db, p.token);
    const [first] = await ctx.db.select().from(customers).where(eq(customers.id, p.id));

    await unsubscribeByToken(ctx.db, p.token);
    const [second] = await ctx.db.select().from(customers).where(eq(customers.id, p.id));

    // The original timestamp survives: the date they left is the date they left.
    expect(second!.unsubscribedAt).toEqual(first!.unsubscribedAt);
    expect(second!.marketingOptIn).toBe(false);
  });

  it("does nothing for an unknown or empty token, and never throws", async () => {
    const p = await addCustomer({ phone: "01711111111" });
    await expect(unsubscribeByToken(ctx.db, "")).resolves.toBeUndefined();
    await expect(
      unsubscribeByToken(ctx.db, "00000000-0000-0000-0000-000000000000"),
    ).resolves.toBeUndefined();

    const [row] = await ctx.db.select().from(customers).where(eq(customers.id, p.id));
    expect(row!.marketingOptIn).toBe(true);
  });
});
