"use client";

import { useState, useTransition } from "react";
import { Card, CardTitle } from "@/components/dash";
import { launchCampaign, saveCampaign, sendTest, type CampaignInput } from "./actions";

interface CampaignRow {
  id: string;
  name: string;
  subject: string;
  status: "draft" | "sending" | "sent" | "failed";
  recipientCount: number;
  sentCount: number;
  failedCount: number;
  createdAt: Date;
  sentAt: Date | null;
}

const EMPTY: CampaignInput = {
  name: "",
  subject: "",
  preheader: "",
  heading: "",
  body: "",
  ctaLabel: "",
  ctaUrl: "",
};

const field =
  "mt-2 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm text-cream outline-none focus:border-gold/50";
const labelCls = "font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash";

/**
 * The campaign desk.
 *
 * Composing is cheap and reversible; sending is neither. So the two are
 * separated by a deliberate wall: a draft is saved first, a test must go to a
 * real inbox, and the launch asks for the campaign's name typed out. None of
 * that is friction for its own sake — a campaign cannot be recalled, and the
 * cost of a mistake is measured in unsubscribes and spam reports.
 */
export default function MarketingEditor({
  initial,
  reach,
  budget,
}: {
  initial: CampaignRow[];
  reach: number;
  budget: {
    cap: number;
    used: number;
    usedMarketing: number;
    usedTransactional: number;
    remaining: number;
  };
}) {
  // Mirrors TRANSACTIONAL_RESERVE on the server. The server is the authority;
  // this only decides whether the button looks available.
  const allowance = Math.max(0, budget.remaining - 50);
  const overBudget = reach > allowance;
  const [draft, setDraft] = useState<CampaignInput>(EMPTY);
  const [state, setState] = useState<{ error?: string; success?: string }>({});
  const [testTo, setTestTo] = useState("");
  const [confirm, setConfirm] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();

  const set = (k: keyof CampaignInput) => (v: string) => {
    setDraft((d) => ({ ...d, [k]: v }));
    setState({});
  };

  const run = (fn: () => Promise<{ error?: string; success?: string }>) =>
    startTransition(async () => setState(await fn()));

  return (
    <div className="mt-8 space-y-6">
      <Card>
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <CardTitle>Who will receive this</CardTitle>
          <p className="font-display text-3xl text-gold">{reach}</p>
        </div>
        <p className="mt-2 text-sm text-mist">
          {reach === 0
            ? "Nobody has opted in yet. Customers grant permission with the “Keep me posted” box at checkout; until someone does, a campaign has no audience."
            : `${reach} customer${reach === 1 ? "" : "s"} gave an email address and asked to hear from you, and have not unsubscribed.`}
        </p>
        <p className="mt-2 text-xs text-ash">
          Customers who never opted in, who unsubscribed, who have no email, or whose account is
          suspended are excluded automatically. There is no way to override that from this page.
        </p>
      </Card>

      <Card>
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <CardTitle>Today&rsquo;s email allowance</CardTitle>
          <p className="dash-num text-sm text-mist">
            <span className={budget.remaining === 0 ? "text-bordeaux-soft" : "text-cream"}>
              {budget.used}
            </span>{" "}
            / {budget.cap} used
          </p>
        </div>
        <p className="mt-2 text-sm text-mist">
          {budget.usedMarketing} campaign · {budget.usedTransactional} order emails. Marketing and
          order mail share one daily allowance, and it resets at midnight UTC.
        </p>
        <p className="mt-2 text-xs text-ash">
          Up to {allowance} may go to a campaign right now — 50 are held back so customers who buy
          today still get their confirmation.
        </p>
        {overBudget && reach > 0 && (
          <p className="mt-3 text-sm text-bordeaux-soft">
            A campaign to {reach} will not fit in today&rsquo;s allowance. Sending would reach some
            customers and not others, so it is blocked until tomorrow.
          </p>
        )}
      </Card>

      <Card>
        <CardTitle>Compose</CardTitle>
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <label className="block">
            <span className={labelCls}>Internal name</span>
            <input
              className={field}
              value={draft.name}
              onChange={(e) => set("name")(e.target.value)}
              placeholder="Eid drop — first look"
            />
            <span className="mt-1 block text-xs text-ash">Never shown to customers.</span>
          </label>

          <label className="block">
            <span className={labelCls}>Subject</span>
            <input
              className={field}
              value={draft.subject}
              onChange={(e) => set("subject")(e.target.value)}
              placeholder="The Eid edit is here"
            />
          </label>

          <label className="block md:col-span-2">
            <span className={labelCls}>Preview line</span>
            <input
              className={field}
              value={draft.preheader ?? ""}
              onChange={(e) => set("preheader")(e.target.value)}
              placeholder="Twelve pieces, cut for the season."
            />
            <span className="mt-1 block text-xs text-ash">
              The grey line mail apps show after the subject.
            </span>
          </label>

          <label className="block md:col-span-2">
            <span className={labelCls}>Heading</span>
            <input
              className={field}
              value={draft.heading}
              onChange={(e) => set("heading")(e.target.value)}
              placeholder="The Eid edit"
            />
          </label>

          <label className="block md:col-span-2">
            <span className={labelCls}>Body</span>
            <textarea
              className={`${field} min-h-40 resize-y`}
              value={draft.body}
              onChange={(e) => set("body")(e.target.value)}
              placeholder={"Leave a blank line between paragraphs.\n\nEach one becomes its own paragraph in the email."}
            />
          </label>

          <label className="block">
            <span className={labelCls}>Button label</span>
            <input
              className={field}
              value={draft.ctaLabel ?? ""}
              onChange={(e) => set("ctaLabel")(e.target.value)}
              placeholder="See the edit"
            />
          </label>

          <label className="block">
            <span className={labelCls}>Button link</span>
            <input
              className={field}
              value={draft.ctaUrl ?? ""}
              onChange={(e) => set("ctaUrl")(e.target.value)}
              placeholder="https://…"
            />
            <span className="mt-1 block text-xs text-ash">
              http and https only; anything else is dropped.
            </span>
          </label>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-4">
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              run(async () => {
                const res = await saveCampaign(draft);
                if (res.success) setDraft(EMPTY);
                return res;
              })
            }
            className="rounded-full bg-gold px-6 py-2.5 font-sans-luxe text-xs uppercase tracking-wide-luxe text-navy-deep transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {pending ? "Working…" : "Save as draft"}
          </button>
          <span aria-live="polite" className="text-sm">
            {state.error && <span className="text-bordeaux-soft">{state.error}</span>}
            {state.success && <span className="text-gold-soft">{state.success}</span>}
          </span>
        </div>
        <p className="mt-3 text-xs text-ash">
          Saving sends nothing. Reload the page to see it in the list below.
        </p>
      </Card>

      <Card>
        <CardTitle>Campaigns</CardTitle>
        {initial.length === 0 ? (
          <p className="mt-4 text-sm text-mist">Nothing yet.</p>
        ) : (
          <ul className="mt-5 space-y-4">
            {initial.map((c) => (
              <li key={c.id} className="dash-divide border-b pb-4 last:border-b-0">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-sm text-cream">{c.name}</span>
                  <span
                    className={`font-sans-luxe text-[10px] uppercase tracking-wide-luxe ${
                      c.status === "sent"
                        ? "text-gold"
                        : c.status === "failed"
                          ? "text-bordeaux-soft"
                          : "text-ash"
                    }`}
                  >
                    {c.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-ash">{c.subject}</p>
                {c.status !== "draft" && (
                  <p className="mt-1 text-xs text-mist">
                    {c.sentCount} sent · {c.failedCount} failed · of {c.recipientCount}
                  </p>
                )}

                {c.status === "draft" && (
                  <div className="mt-4 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        className={`${field} mt-0 max-w-64`}
                        value={testTo}
                        onChange={(e) => setTestTo(e.target.value)}
                        placeholder="you@example.com"
                        aria-label={`Send a test of ${c.name} to`}
                      />
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => run(() => sendTest(c.id, testTo))}
                        className="rounded-full border border-white/15 px-4 py-2 font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-cream transition-colors hover:border-gold/50 disabled:opacity-50"
                      >
                        Send test
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        className={`${field} mt-0 max-w-64`}
                        value={confirm[c.id] ?? ""}
                        onChange={(e) => setConfirm((s) => ({ ...s, [c.id]: e.target.value }))}
                        placeholder={`Type “${c.name}” to confirm`}
                        aria-label={`Type the campaign name to confirm sending ${c.name}`}
                      />
                      <button
                        type="button"
                        disabled={
                          pending ||
                          (confirm[c.id] ?? "") !== c.name ||
                          reach === 0 ||
                          overBudget
                        }
                        onClick={() => run(() => launchCampaign(c.id, confirm[c.id] ?? ""))}
                        className="rounded-full bg-bordeaux px-5 py-2 font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-cream transition-opacity hover:opacity-90 disabled:opacity-40"
                      >
                        Send to {reach}
                      </button>
                    </div>
                    <p className="text-xs text-ash">
                      This cannot be undone or recalled. Send a test to yourself first.
                    </p>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
