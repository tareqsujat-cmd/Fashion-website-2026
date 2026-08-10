import { describe, expect, it } from "vitest";
import {
  escapeHtml,
  greetingFor,
  mayReceiveMarketing,
  renderCampaign,
  safeUrl,
  unsubscribePostUrl,
  unsubscribeUrl,
  type MarketingRecipient,
} from "./marketing";

const person = (over: Partial<MarketingRecipient> = {}): MarketingRecipient => ({
  id: "c1",
  email: "a@example.com",
  name: "Ayesha Rahman",
  status: "active",
  marketingOptIn: true,
  unsubscribedAt: null,
  marketingToken: "tok-123",
  ...over,
});

/* ══ Who may be mailed. The most important tests in this file. ═══════════ */

describe("🔒 consent", () => {
  it("mails someone who opted in and has an address", () => {
    expect(mayReceiveMarketing(person())).toBe(true);
  });

  it("REFUSES anyone who never opted in", () => {
    expect(mayReceiveMarketing(person({ marketingOptIn: false }))).toBe(false);
  });

  it("REFUSES anyone who unsubscribed, even if the flag was left on", () => {
    // Withdrawal outranks the earlier yes. If these two ever disagree, the
    // answer is always no.
    expect(
      mayReceiveMarketing(person({ marketingOptIn: true, unsubscribedAt: new Date() })),
    ).toBe(false);
  });

  it("REFUSES a suspended account", () => {
    expect(mayReceiveMarketing(person({ status: "suspended" }))).toBe(false);
  });

  it("REFUSES someone with no email — the common case here", () => {
    expect(mayReceiveMarketing(person({ email: null }))).toBe(false);
    expect(mayReceiveMarketing(person({ email: "" }))).toBe(false);
    expect(mayReceiveMarketing(person({ email: "not-an-address" }))).toBe(false);
  });
});

/* ══ Rendering ═══════════════════════════════════════════════════════════ */

describe("campaign rendering", () => {
  const content = {
    subject: "The Eid edit is here",
    preheader: "Twelve pieces.",
    heading: "The Eid edit",
    body: "First paragraph.\n\nSecond paragraph.",
    ctaLabel: "See the edit",
    ctaUrl: "https://tareq.example/shop",
  };

  it("greets by first name, and falls back to something that is not a bug", () => {
    expect(greetingFor({ name: "Ayesha Rahman" })).toBe("Ayesha");
    expect(greetingFor({ name: null })).toBe("there");
    expect(greetingFor({ name: "  " })).toBe("there");
    // A one-letter name reads as a data error; don't put it in a greeting.
    expect(greetingFor({ name: "A" })).toBe("there");
  });

  it("always carries the unsubscribe link in both bodies", () => {
    const out = renderCampaign(content, person(), "https://site/unsubscribe/tok-123");
    expect(out.html).toContain("https://site/unsubscribe/tok-123");
    expect(out.text).toContain("https://site/unsubscribe/tok-123");
    expect(out.html).toContain("Unsubscribe");
  });

  it("splits blank-line separated paragraphs", () => {
    const out = renderCampaign(content, person(), "https://site/u/x");
    expect(out.html).toContain("First paragraph.");
    expect(out.html).toContain("Second paragraph.");
    expect(out.text).toContain("First paragraph.\n\nSecond paragraph.");
  });

  it("escapes admin-authored copy rather than trusting it", () => {
    const out = renderCampaign(
      { ...content, heading: "<script>alert(1)</script>", body: "5 > 3 & rising" },
      person(),
      "https://site/u/x",
    );
    expect(out.html).not.toContain("<script>");
    expect(out.html).toContain("&lt;script&gt;");
    expect(out.html).toContain("5 &gt; 3 &amp; rising");
  });

  it("escapes a name so a hostile display name cannot inject markup", () => {
    const out = renderCampaign(content, person({ name: '<img src=x onerror=1>' }), "https://s/u");
    expect(out.html).not.toContain("<img");
  });

  it("drops a call-to-action that is not http(s)", () => {
    expect(safeUrl("javascript:alert(1)")).toBeNull();
    expect(safeUrl("data:text/html,hi")).toBeNull();
    expect(safeUrl("not a url")).toBeNull();
    expect(safeUrl(null)).toBeNull();
    expect(safeUrl("https://ok.example/x")).toBe("https://ok.example/x");

    const out = renderCampaign(
      { ...content, ctaUrl: "javascript:alert(1)" },
      person(),
      "https://s/u",
    );
    expect(out.html).not.toContain("javascript:");
  });

  it("omits the button entirely when there is no link", () => {
    const out = renderCampaign({ ...content, ctaUrl: null }, person(), "https://s/u");
    expect(out.html).not.toContain("See the edit");
  });

  it("hides the preheader from the visible body", () => {
    const out = renderCampaign(content, person(), "https://s/u");
    expect(out.html).toContain("display:none");
    expect(out.html).toContain("Twelve pieces.");
  });
});

describe("unsubscribe links", () => {
  it("builds a page link and a separate one-click POST endpoint", () => {
    // These must differ: a POST to the page is a 405, and a client that gets
    // one stops offering its Unsubscribe button.
    expect(unsubscribeUrl("https://site.com", "tok")).toBe("https://site.com/unsubscribe/tok");
    expect(unsubscribePostUrl("https://site.com", "tok")).toBe(
      "https://site.com/api/unsubscribe/tok",
    );
  });

  it("tolerates a trailing slash on the site url", () => {
    expect(unsubscribeUrl("https://site.com/", "tok")).toBe("https://site.com/unsubscribe/tok");
  });

  it("encodes the token", () => {
    expect(unsubscribeUrl("https://s.com", "a/b c")).toBe("https://s.com/unsubscribe/a%2Fb%20c");
  });
});

describe("escapeHtml", () => {
  it("covers the five characters that matter", () => {
    expect(escapeHtml(`<>&"'`)).toBe("&lt;&gt;&amp;&quot;&#39;");
  });
});
