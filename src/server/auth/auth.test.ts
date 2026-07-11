import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { createTestDb } from "../db/testing";
import type { TestDb } from "../db/testing";
import { adminSessions, adminUsers, auditLogs } from "../db/schema";
import { hashPassword, needsRehash, verifyPassword } from "./password";
import {
  ADMIN_SESSION_TTL_MS,
  hashSessionToken,
  isSessionValid,
  issueSession,
} from "./session";
import {
  ForbiddenError,
  PERMISSIONS,
  ROLE_KEYS,
  UnauthenticatedError,
  hasPermission,
  permissionsForRoles,
  requirePermission,
} from "./rbac";
import { assignRoles, seedRbac } from "./seed";
import {
  resolveAdminPrincipal,
  revokeAllSessionsForAdmin,
  revokeSession,
} from "./principal";
import { redact, writeAudit } from "../audit/log";

let ctx: TestDb;

beforeAll(async () => {
  ctx = await createTestDb();
  await seedRbac(ctx.db);
}, 60_000);

afterAll(async () => {
  await ctx.close();
});

/** Create an admin and an active session; returns the raw token. */
async function makeAdmin(email: string, roleKeys: Parameters<typeof assignRoles>[2]) {
  const [user] = await ctx.db
    .insert(adminUsers)
    .values({
      email,
      passwordHash: await hashPassword("a-sufficiently-long-password"),
      name: "Test Admin",
    })
    .returning({ id: adminUsers.id });

  expect(user).toBeDefined();
  const adminUserId = user!.id;
  await assignRoles(ctx.db, adminUserId, roleKeys);

  const session = issueSession(ADMIN_SESSION_TTL_MS);
  await ctx.db.insert(adminSessions).values({
    adminUserId,
    tokenHash: session.tokenHash,
    expiresAt: session.expiresAt,
  });
  return { adminUserId, token: session.token };
}

/* ── Migrations ─────────────────────────────────────────────────────────── */

describe("migrations", () => {
  it("apply the committed SQL against real postgres", async () => {
    const res = await ctx.client.query<{ table_name: string }>(
      `select table_name from information_schema.tables
       where table_schema='public' order by table_name`,
    );
    const names = new Set(res.rows.map((r) => r.table_name));

    // Assert PRESENCE, not an exact list. An exact list fails on every new
    // migration for no reason, which trains people to "fix" the test without
    // reading it.
    for (const t of [
      "admin_sessions",
      "admin_user_roles",
      "admin_users",
      "audit_logs",
      "customer_sessions",
      "customers",
      "permissions",
      "role_permissions",
      "roles",
      // Catalogue (Phase 1)
      "brands",
      "categories",
      "collections",
      "products",
      "product_variants",
      "product_media",
      "product_tags",
      "inventory",
      "inventory_adjustments",
    ]) {
      expect(names.has(t), `missing table: ${t}`).toBe(true);
    }
  });

  it("stores timestamps as timestamptz, never naive", async () => {
    const res = await ctx.client.query<{ column_name: string; data_type: string }>(
      `select column_name, data_type from information_schema.columns
       where table_schema='public' and data_type like 'timestamp%'`,
    );
    expect(res.rows.length).toBeGreaterThan(0);
    for (const row of res.rows) {
      expect(row.data_type).toBe("timestamp with time zone");
    }
  });

  it("enforces unique admin emails", async () => {
    await ctx.db.insert(adminUsers).values({
      email: "dupe@example.com",
      passwordHash: "x",
      name: "A",
    });
    await expect(
      ctx.db.insert(adminUsers).values({
        email: "dupe@example.com",
        passwordHash: "y",
        name: "B",
      }),
    ).rejects.toThrow();
  });
});

/* ── Passwords ──────────────────────────────────────────────────────────── */

describe("password hashing", () => {
  it("produces argon2id hashes and never stores the plaintext", async () => {
    const hash = await hashPassword("correct horse battery staple");
    expect(hash.startsWith("$argon2id$")).toBe(true);
    expect(hash).not.toContain("correct horse");
  });

  it("verifies the right password and rejects the wrong one", async () => {
    const hash = await hashPassword("correct horse battery staple");
    expect(await verifyPassword(hash, "correct horse battery staple")).toBe(true);
    expect(await verifyPassword(hash, "wrong password entirely")).toBe(false);
  });

  it("salts: the same password hashes differently every time", async () => {
    const a = await hashPassword("correct horse battery staple");
    const b = await hashPassword("correct horse battery staple");
    expect(a).not.toBe(b);
  });

  it("returns false rather than throwing on a malformed stored hash", async () => {
    expect(await verifyPassword("not-a-hash", "anything")).toBe(false);
  });

  it("rejects passwords shorter than 12 characters", async () => {
    await expect(hashPassword("short")).rejects.toThrow(/at least 12/);
  });

  it("flags hashes made with weaker parameters for rehash", async () => {
    expect(needsRehash("$argon2id$v=19$m=4096,t=1,p=1$abc$def")).toBe(true);
    expect(needsRehash(await hashPassword("correct horse battery staple"))).toBe(false);
  });
});

/* ── Sessions ───────────────────────────────────────────────────────────── */

describe("session tokens", () => {
  it("never persists the token itself, only its digest", () => {
    const s = issueSession(ADMIN_SESSION_TTL_MS);
    expect(s.tokenHash).not.toBe(s.token);
    expect(s.tokenHash).toBe(hashSessionToken(s.token));
    expect(s.tokenHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("issues 256 bits of entropy, and never repeats", () => {
    const tokens = new Set(
      Array.from({ length: 500 }, () => issueSession(1000).token),
    );
    expect(tokens.size).toBe(500);
    // 32 raw bytes → 43 base64url chars
    expect([...tokens][0]!.length).toBe(43);
  });

  it("treats expired and revoked sessions as invalid", () => {
    const now = new Date("2026-01-01T00:00:00Z");
    const future = new Date(now.getTime() + 1000);
    const past = new Date(now.getTime() - 1000);

    expect(isSessionValid({ expiresAt: future, revokedAt: null }, now)).toBe(true);
    expect(isSessionValid({ expiresAt: past, revokedAt: null }, now)).toBe(false);
    expect(isSessionValid({ expiresAt: future, revokedAt: now }, now)).toBe(false);
    expect(isSessionValid(undefined, now)).toBe(false);
  });
});

/* ── RBAC (pure) ────────────────────────────────────────────────────────── */

describe("rbac model", () => {
  it("gives the administrator every permission", () => {
    const perms = permissionsForRoles([ROLE_KEYS.ADMINISTRATOR]);
    expect(perms.size).toBe(Object.values(PERMISSIONS).length);
  });

  it("denies customer support the ability to refund or change prices", () => {
    const perms = permissionsForRoles([ROLE_KEYS.CUSTOMER_SUPPORT]);
    expect(perms.has(PERMISSIONS.ORDER_READ)).toBe(true);
    expect(perms.has(PERMISSIONS.ORDER_REFUND)).toBe(false);
    expect(perms.has(PERMISSIONS.PRODUCT_WRITE)).toBe(false);
    expect(perms.has(PERMISSIONS.SETTINGS_WRITE)).toBe(false);
  });

  it("denies the content manager any access to orders", () => {
    const perms = permissionsForRoles([ROLE_KEYS.CONTENT_MANAGER]);
    expect(perms.has(PERMISSIONS.ORDER_READ)).toBe(false);
    expect(perms.has(PERMISSIONS.CONTENT_WRITE)).toBe(true);
  });

  it("unions permissions across multiple roles", () => {
    const perms = permissionsForRoles([
      ROLE_KEYS.CONTENT_MANAGER,
      ROLE_KEYS.INVENTORY_MANAGER,
    ]);
    expect(perms.has(PERMISSIONS.CONTENT_WRITE)).toBe(true);
    expect(perms.has(PERMISSIONS.INVENTORY_ADJUST)).toBe(true);
  });

  it("requirePermission throws Forbidden, and Unauthenticated when absent", () => {
    const principal = {
      adminUserId: "x",
      permissions: permissionsForRoles([ROLE_KEYS.CUSTOMER_SUPPORT]),
    };
    expect(() => requirePermission(principal, PERMISSIONS.ORDER_READ)).not.toThrow();
    expect(() => requirePermission(principal, PERMISSIONS.ORDER_REFUND)).toThrow(
      ForbiddenError,
    );
    expect(() => requirePermission(null, PERMISSIONS.ORDER_READ)).toThrow(
      UnauthenticatedError,
    );
    expect(hasPermission(null, PERMISSIONS.ORDER_READ)).toBe(false);
  });
});

/* ── RBAC resolved from the database (the real path) ────────────────────── */

describe("resolveAdminPrincipal", () => {
  it("resolves permissions from the database for a valid session", async () => {
    const { adminUserId, token } = await makeAdmin("sm@example.com", [
      ROLE_KEYS.STORE_MANAGER,
    ]);
    const principal = await resolveAdminPrincipal(ctx.db, token);
    expect(principal?.adminUserId).toBe(adminUserId);
    expect(principal?.permissions.has(PERMISSIONS.ORDER_APPROVE)).toBe(true);
    expect(principal?.permissions.has(PERMISSIONS.ADMIN_USER_MANAGE)).toBe(false);
  });

  it("denies the refund permission to a real customer-support session", async () => {
    const { token } = await makeAdmin("cs@example.com", [ROLE_KEYS.CUSTOMER_SUPPORT]);
    const principal = await resolveAdminPrincipal(ctx.db, token);
    expect(() => requirePermission(principal, PERMISSIONS.ORDER_REFUND)).toThrow(
      ForbiddenError,
    );
  });

  it("returns null for an unknown, absent, or garbage token", async () => {
    expect(await resolveAdminPrincipal(ctx.db, undefined)).toBeNull();
    expect(await resolveAdminPrincipal(ctx.db, "not-a-real-token")).toBeNull();
  });

  it("returns null once the session is revoked (logout takes effect at once)", async () => {
    const { token } = await makeAdmin("revoke@example.com", [ROLE_KEYS.STORE_MANAGER]);
    expect(await resolveAdminPrincipal(ctx.db, token)).not.toBeNull();
    await revokeSession(ctx.db, token);
    expect(await resolveAdminPrincipal(ctx.db, token)).toBeNull();
  });

  it("returns null for an expired session", async () => {
    const { token } = await makeAdmin("expired@example.com", [ROLE_KEYS.STORE_MANAGER]);
    const future = new Date(Date.now() + ADMIN_SESSION_TTL_MS + 60_000);
    expect(await resolveAdminPrincipal(ctx.db, token, future)).toBeNull();
  });

  it("revokes every session when an admin is dismissed", async () => {
    const { adminUserId, token } = await makeAdmin("fired@example.com", [
      ROLE_KEYS.STORE_MANAGER,
    ]);
    await revokeAllSessionsForAdmin(ctx.db, adminUserId);
    expect(await resolveAdminPrincipal(ctx.db, token)).toBeNull();
  });

  it("denies a suspended account even with a live session token", async () => {
    const { adminUserId, token } = await makeAdmin("suspended@example.com", [
      ROLE_KEYS.STORE_MANAGER,
    ]);
    await ctx.db
      .update(adminUsers)
      .set({ status: "suspended" })
      .where(eq(adminUsers.id, adminUserId));
    expect(await resolveAdminPrincipal(ctx.db, token)).toBeNull();
  });

  it("denies a locked-out account", async () => {
    const { adminUserId, token } = await makeAdmin("locked@example.com", [
      ROLE_KEYS.STORE_MANAGER,
    ]);
    await ctx.db
      .update(adminUsers)
      .set({ lockedUntil: new Date(Date.now() + 60_000) })
      .where(eq(adminUsers.id, adminUserId));
    expect(await resolveAdminPrincipal(ctx.db, token)).toBeNull();
  });

  it("reflects a role change on the very next request", async () => {
    const { adminUserId, token } = await makeAdmin("promoted@example.com", [
      ROLE_KEYS.CONTENT_MANAGER,
    ]);
    const before = await resolveAdminPrincipal(ctx.db, token);
    expect(before?.permissions.has(PERMISSIONS.ORDER_APPROVE)).toBe(false);

    await assignRoles(ctx.db, adminUserId, [ROLE_KEYS.STORE_MANAGER]);

    const after = await resolveAdminPrincipal(ctx.db, token);
    expect(after?.permissions.has(PERMISSIONS.ORDER_APPROVE)).toBe(true);
  });
});

/* ── Seeding ────────────────────────────────────────────────────────────── */

describe("seedRbac", () => {
  it("is idempotent", async () => {
    await seedRbac(ctx.db);
    await seedRbac(ctx.db);
    const { rows } = await ctx.client.query<{ n: string }>(
      "select count(*)::text as n from permissions",
    );
    expect(Number(rows[0]!.n)).toBe(Object.values(PERMISSIONS).length);
  });
});

/* ── Audit log ──────────────────────────────────────────────────────────── */

describe("audit log", () => {
  it("records who did what to which entity", async () => {
    await writeAudit(ctx.db, {
      actorType: "admin",
      actorId: null,
      action: "order.approve",
      entity: "order",
      entityId: "ord_123",
      before: { status: "awaiting_approval" },
      after: { status: "approved" },
      ip: "203.0.113.7",
    });

    const rows = await ctx.db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.entityId, "ord_123"));

    expect(rows).toHaveLength(1);
    expect(rows[0]!.action).toBe("order.approve");
    expect(rows[0]!.after).toEqual({ status: "approved" });
  });

  it("redacts secrets even when a caller passes a whole row", () => {
    const cleaned = redact({
      email: "a@b.com",
      passwordHash: "$argon2id$…",
      nested: { token: "abc", keep: 1 },
    }) as Record<string, unknown>;
    const nested = cleaned["nested"] as Record<string, unknown>;

    expect(cleaned["email"]).toBe("a@b.com");
    expect(cleaned["passwordHash"]).toBe("[redacted]");
    expect(nested["token"]).toBe("[redacted]");
    expect(nested["keep"]).toBe(1);
  });
});
