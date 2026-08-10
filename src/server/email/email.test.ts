import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getEmailProvider, usingRealEmail } from "./registry";
import { parseFrom } from "./brevo";

/**
 * Which provider is live, and how EMAIL_FROM is read.
 *
 * The claim that matters is negative: nothing may email a real person unless it
 * was switched on deliberately. A test run or a local dev server that quietly
 * mails customers is a far worse bug than one that fails to send.
 */

const KEYS = [
  "EMAIL_USE_REAL_EMAIL",
  "EMAIL_PROVIDER",
  "RESEND_API_KEY",
  "BREVO_API_KEY",
  "EMAIL_FROM",
] as const;

let saved: Record<string, string | undefined> = {};

beforeEach(() => {
  saved = {};
  for (const k of KEYS) {
    saved[k] = process.env[k];
    delete process.env[k];
  }
});

afterEach(() => {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

describe("🔒 nothing sends unless it was switched on", () => {
  it("uses the console provider by default, even with credentials present", () => {
    process.env["RESEND_API_KEY"] = "re_test";
    process.env["BREVO_API_KEY"] = "xkeysib-test";
    process.env["EMAIL_FROM"] = "Tareq & Co <orders@example.com>";
    // EMAIL_USE_REAL_EMAIL is NOT set — the opt-in is the whole guard.
    expect(getEmailProvider().name).toBe("console");
    expect(usingRealEmail()).toBe(false);
  });

  it("falls back to console when switched on but NOT configured", () => {
    process.env["EMAIL_USE_REAL_EMAIL"] = "1";
    expect(getEmailProvider().name).toBe("console");
    expect(usingRealEmail()).toBe(false);
  });

  it("falls back to console when the chosen provider has no key", () => {
    process.env["EMAIL_USE_REAL_EMAIL"] = "1";
    process.env["EMAIL_PROVIDER"] = "brevo";
    process.env["EMAIL_FROM"] = "Tareq & Co <orders@example.com>";
    // Only Resend is configured, but Brevo was demanded — do not silently
    // substitute a different sender.
    process.env["RESEND_API_KEY"] = "re_test";
    expect(getEmailProvider().name).toBe("console");
  });
});

describe("provider selection", () => {
  beforeEach(() => {
    process.env["EMAIL_USE_REAL_EMAIL"] = "1";
    process.env["EMAIL_FROM"] = "Tareq & Co <orders@example.com>";
  });

  it("uses Resend when it is the only one configured", () => {
    process.env["RESEND_API_KEY"] = "re_test";
    expect(getEmailProvider().name).toBe("resend");
    expect(usingRealEmail()).toBe(true);
  });

  it("uses Brevo when it is the only one configured", () => {
    process.env["BREVO_API_KEY"] = "xkeysib-test";
    expect(getEmailProvider().name).toBe("brevo");
    expect(usingRealEmail()).toBe(true);
  });

  it("honours an explicit EMAIL_PROVIDER when both are configured", () => {
    process.env["RESEND_API_KEY"] = "re_test";
    process.env["BREVO_API_KEY"] = "xkeysib-test";

    process.env["EMAIL_PROVIDER"] = "resend";
    expect(getEmailProvider().name).toBe("resend");

    process.env["EMAIL_PROVIDER"] = "brevo";
    expect(getEmailProvider().name).toBe("brevo");
  });
});

describe("EMAIL_FROM parsing (Brevo needs the halves separately)", () => {
  it("splits a display name from the address", () => {
    expect(parseFrom("Tareq & Co <orders@tareqandco.com>")).toEqual({
      name: "Tareq & Co",
      email: "orders@tareqandco.com",
    });
  });

  it("accepts a bare address", () => {
    expect(parseFrom("orders@tareqandco.com")).toEqual({
      name: "Tareq & Co",
      email: "orders@tareqandco.com",
    });
  });

  it("tolerates quotes and stray whitespace", () => {
    expect(parseFrom('  "Tareq & Co"  < orders@tareqandco.com > ')).toEqual({
      name: "Tareq & Co",
      email: "orders@tareqandco.com",
    });
  });

  it("REFUSES a malformed value rather than sending from nowhere", () => {
    expect(parseFrom("not-an-email")).toBeNull();
    expect(parseFrom("")).toBeNull();
  });
});
