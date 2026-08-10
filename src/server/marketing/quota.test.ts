import { describe, expect, it } from "vitest";
import { judge, startOfDayUtc, TRANSACTIONAL_RESERVE, type SendBudget } from "./quota";

const budget = (over: Partial<SendBudget> = {}): SendBudget => {
  const cap = over.cap ?? 300;
  const usedMarketing = over.usedMarketing ?? 0;
  const usedTransactional = over.usedTransactional ?? 0;
  const used = over.used ?? usedMarketing + usedTransactional;
  return {
    cap,
    usedMarketing,
    usedTransactional,
    used,
    remaining: over.remaining ?? Math.max(0, cap - used),
  };
};

describe("daily send budget", () => {
  it("allows a campaign that fits, keeping the reserve back", () => {
    const v = judge(budget(), 100);
    expect(v.ok).toBe(true);
    expect(v.allowance).toBe(300 - TRANSACTIONAL_RESERVE);
  });

  it("🔒 REFUSES a campaign larger than the day can finish", () => {
    // Half a campaign is worse than none: some customers get "ends tonight"
    // and the rest never hear about it.
    const v = judge(budget(), 260);
    expect(v.ok).toBe(false);
    expect(v.reason).toMatch(/some customers and not others/);
  });

  it("🔒 counts order emails against the same allowance", () => {
    // 260 transactional already sent leaves 40, minus the reserve = 0.
    const v = judge(budget({ usedTransactional: 260 }), 10);
    expect(v.ok).toBe(false);
    expect(v.reason).toMatch(/allowance is spent/);
  });

  it("always reserves headroom for order confirmations", () => {
    const v = judge(budget({ usedMarketing: 250 }), 1);
    // 50 remain, all of them reserved — a campaign gets none of it.
    expect(v.allowance).toBe(0);
    expect(v.ok).toBe(false);
  });

  it("refuses an empty audience with a plain reason", () => {
    const v = judge(budget(), 0);
    expect(v.ok).toBe(false);
    expect(v.reason).toMatch(/nobody to send to/);
  });

  it("respects a raised cap on a paid plan", () => {
    const v = judge(budget({ cap: 20_000 }), 5_000);
    expect(v.ok).toBe(true);
  });

  it("uses midnight UTC as the boundary, matching the provider's counter", () => {
    const d = startOfDayUtc(new Date("2026-08-11T18:42:07.123Z"));
    expect(d.toISOString()).toBe("2026-08-11T00:00:00.000Z");
  });
});
