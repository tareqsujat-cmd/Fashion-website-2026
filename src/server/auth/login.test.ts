import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { createTestDb } from "../db/testing";
import type { TestDb } from "../db/testing";
import { adminUsers } from "../db/schema";
import { hashPassword } from "./password";
import { seedRbac } from "./seed";
import {
  LOCKOUT_MS,
  MAX_FAILED_ATTEMPTS,
  createAdminSession,
  verifyAdminLogin,
} from "./login";
import { resolveAdminPrincipal } from "./principal";
import {
  generateTotpSecret,
  totpEnrolmentUri,
  totpTimeStep,
  verifyTotp,
} from "./totp";
import { Secret, TOTP } from "otpauth";

const PASSWORD = "a-sufficiently-long-password";
let ctx: TestDb;

beforeAll(async () => {
  ctx = await createTestDb();
  await seedRbac(ctx.db);
}, 60_000);

afterAll(async () => {
  await ctx.close();
});

async function makeUser(email: string, extra: Record<string, unknown> = {}) {
  const [row] = await ctx.db
    .insert(adminUsers)
    .values({
      email,
      passwordHash: await hashPassword(PASSWORD),
      name: "Admin",
      ...extra,
    })
    .returning({ id: adminUsers.id });
  return row!.id;
}

describe("verifyAdminLogin", () => {
  it("accepts the correct password", async () => {
    await makeUser("ok@example.com");
    const res = await verifyAdminLogin(ctx.db, "ok@example.com", PASSWORD);
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.requiresTotp).toBe(false);
  });

  it("normalises email case and surrounding whitespace", async () => {
    await makeUser("case@example.com");
    const res = await verifyAdminLogin(ctx.db, "  CASE@Example.COM ", PASSWORD);
    expect(res.ok).toBe(true);
  });

  it("rejects the wrong password", async () => {
    await makeUser("wrong@example.com");
    const res = await verifyAdminLogin(ctx.db, "wrong@example.com", "not-the-password");
    expect(res).toEqual({ ok: false, reason: "invalid_credentials" });
  });

  it("gives an unknown account the same answer as a wrong password", async () => {
    const unknown = await verifyAdminLogin(ctx.db, "nobody@example.com", PASSWORD);
    expect(unknown).toEqual({ ok: false, reason: "invalid_credentials" });
  });

  it("does not leak account existence through response time", async () => {
    await makeUser("timing@example.com");

    const time = async (email: string) => {
      const t0 = performance.now();
      await verifyAdminLogin(ctx.db, email, "definitely-wrong-password");
      return performance.now() - t0;
    };

    // Both paths must run one argon2 verification. Without the dummy-hash
    // defence the unknown-user path returns almost instantly.
    const known = await time("timing@example.com");
    const unknown = await time("ghost@example.com");
    const ratio = Math.max(known, unknown) / Math.max(1, Math.min(known, unknown));
    expect(ratio).toBeLessThan(3);
  });

  it("locks the account after repeated failures, then rejects the right password", async () => {
    const id = await makeUser("lock@example.com");

    for (let i = 0; i < MAX_FAILED_ATTEMPTS - 1; i++) {
      const r = await verifyAdminLogin(ctx.db, "lock@example.com", "bad");
      expect(r).toEqual({ ok: false, reason: "invalid_credentials" });
    }

    const locking = await verifyAdminLogin(ctx.db, "lock@example.com", "bad");
    expect(locking).toEqual({ ok: false, reason: "locked" });

    // Correct password is now refused while the lock stands.
    const during = await verifyAdminLogin(ctx.db, "lock@example.com", PASSWORD);
    expect(during).toEqual({ ok: false, reason: "locked" });

    // …and accepted again once it lapses.
    const later = new Date(Date.now() + LOCKOUT_MS + 1000);
    const after = await verifyAdminLogin(ctx.db, "lock@example.com", PASSWORD, later);
    expect(after.ok).toBe(true);

    const [row] = await ctx.db
      .select({ failed: adminUsers.failedAttempts })
      .from(adminUsers)
      .where(eq(adminUsers.id, id));
    expect(row!.failed).toBe(0);
  });

  it("resets the failure counter after a successful login", async () => {
    const id = await makeUser("reset@example.com");
    await verifyAdminLogin(ctx.db, "reset@example.com", "bad");
    await verifyAdminLogin(ctx.db, "reset@example.com", PASSWORD);
    const [row] = await ctx.db
      .select({ failed: adminUsers.failedAttempts })
      .from(adminUsers)
      .where(eq(adminUsers.id, id));
    expect(row!.failed).toBe(0);
  });

  it("refuses a suspended account even with the correct password", async () => {
    await makeUser("susp@example.com", { status: "suspended" });
    const res = await verifyAdminLogin(ctx.db, "susp@example.com", PASSWORD);
    expect(res).toEqual({ ok: false, reason: "suspended" });
  });

  it("signals when a second factor is required", async () => {
    await makeUser("totp@example.com", {
      totpSecret: generateTotpSecret(),
      totpEnabledAt: new Date(),
    });
    const res = await verifyAdminLogin(ctx.db, "totp@example.com", PASSWORD);
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.requiresTotp).toBe(true);
  });
});

describe("createAdminSession", () => {
  it("issues a token that resolves to a principal, and stores only its digest", async () => {
    const id = await makeUser("sess@example.com");
    const { token } = await createAdminSession(ctx.db, id, { ip: "203.0.113.9" });

    const principal = await resolveAdminPrincipal(ctx.db, token);
    expect(principal?.adminUserId).toBe(id);

    const { rows } = await ctx.client.query<{ n: string }>(
      `select count(*)::text as n from admin_sessions where token_hash = $1`,
      [token],
    );
    expect(Number(rows[0]!.n)).toBe(0); // the raw token is never stored
  });
});

describe("totp", () => {
  it("accepts a code from the current window — guarding otpauth's falsy 0 delta", () => {
    const secret = generateTotpSecret();
    const code = new TOTP({
      issuer: "Tareq and Co",
      label: "admin",
      algorithm: "SHA1",
      digits: 6,
      period: 30,
      secret: Secret.fromBase32(secret),
    }).generate();

    // otpauth.validate() returns 0 here. A naive truthiness check would fail.
    expect(verifyTotp(secret, code)).toBe(true);
    expect(totpTimeStep(secret, code)).toBeTypeOf("number");
  });

  it("rejects wrong, malformed, and empty codes", () => {
    const secret = generateTotpSecret();
    expect(verifyTotp(secret, "000000")).toBe(false);
    expect(verifyTotp(secret, "12345")).toBe(false);
    expect(verifyTotp(secret, "abcdef")).toBe(false);
    expect(verifyTotp(secret, "")).toBe(false);
    expect(totpTimeStep(secret, "abcdef")).toBeNull();
  });

  it("tolerates spaces, as authenticator apps display codes grouped", () => {
    const secret = generateTotpSecret();
    const code = new TOTP({
      issuer: "Tareq and Co",
      label: "admin",
      algorithm: "SHA1",
      digits: 6,
      period: 30,
      secret: Secret.fromBase32(secret),
    }).generate();
    expect(verifyTotp(secret, `${code.slice(0, 3)} ${code.slice(3)}`)).toBe(true);
  });

  it("generates 160-bit base32 secrets that differ every time", () => {
    const a = generateTotpSecret();
    const b = generateTotpSecret();
    expect(a).toHaveLength(32);
    expect(a).not.toBe(b);
  });

  it("produces an otpauth:// enrolment URI naming the issuer", () => {
    const uri = totpEnrolmentUri(generateTotpSecret(), "admin@example.com");
    expect(uri.startsWith("otpauth://totp/")).toBe(true);
    expect(uri).toContain("issuer=Tareq");
  });

  it("does not accept a code minted for a different secret", () => {
    const a = generateTotpSecret();
    const b = generateTotpSecret();
    const codeForB = new TOTP({
      issuer: "Tareq and Co",
      label: "admin",
      algorithm: "SHA1",
      digits: 6,
      period: 30,
      secret: Secret.fromBase32(b),
    }).generate();
    expect(verifyTotp(a, codeForB)).toBe(false);
  });
});
