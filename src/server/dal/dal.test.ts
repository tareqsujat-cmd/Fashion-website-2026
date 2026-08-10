import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb } from "../db/testing";
import type { TestDb } from "../db/testing";
import { seedRbac } from "../auth/seed";
import {
  ForbiddenError,
  PERMISSIONS,
  ROLE_KEYS,
  UnauthenticatedError,
  permissionsForRoles,
} from "../auth/rbac";
import type { AdminPrincipal } from "../auth/rbac";
import { seedCatalog } from "../catalog/seed-catalog";
import { catalogueStats, getProductDetail, listProducts } from "./products";
import { listStock } from "./inventory";
import { inventory } from "../db/catalog";
import { usdToBdtMinor } from "../catalog/seed-catalog";
import { PRODUCTS } from "@/lib/products";

/** Derived from the catalogue so these assertions never go stale as products
    are added — a piece's variants are the cartesian product of its sizes ×
    colours, exactly as seedCatalog builds them. */
const EXPECTED_PRODUCTS = PRODUCTS.length;
const EXPECTED_VARIANTS = PRODUCTS.reduce(
  (n, p) => n + p.sizes.length * p.colors.length,
  0,
);

let ctx: TestDb;

/** Principals for each role, built exactly as resolveAdminPrincipal would. */
const as = (role: (typeof ROLE_KEYS)[keyof typeof ROLE_KEYS]): AdminPrincipal => ({
  adminUserId: "00000000-0000-0000-0000-000000000001",
  permissions: permissionsForRoles([role]),
});

beforeAll(async () => {
  ctx = await createTestDb();
  await seedRbac(ctx.db);
  await seedCatalog(ctx.db);
}, 120_000);

afterAll(async () => {
  await ctx.close();
});

/* ── The security claim ─────────────────────────────────────────────────────*/

describe("RBAC is enforced in the data-access layer, not the page", () => {
  it("lets a store manager read products", async () => {
    const list = await listProducts(ctx.db, as(ROLE_KEYS.STORE_MANAGER));
    expect(list.total).toBe(EXPECTED_PRODUCTS);
  });

  it("REFUSES a marketing manager access to inventory", async () => {
    // Marketing has product:read but NOT inventory:read. A nav link is hidden
    // from them — but hiding a link is not access control, so the query itself
    // must reject them.
    await expect(
      listStock(ctx.db, as(ROLE_KEYS.MARKETING_MANAGER)),
    ).rejects.toThrow(ForbiddenError);

    await expect(
      catalogueStats(ctx.db, as(ROLE_KEYS.MARKETING_MANAGER)),
    ).rejects.toThrow(ForbiddenError);
  });

  it("lets a content manager READ products but not touch stock", async () => {
    // A content manager legitimately has product:read — they reference products
    // when writing campaigns and lookbooks. What they must never have is stock.
    // (An earlier version of this test asserted they were denied products
    // altogether, which was simply wrong about the model.)
    await expect(
      listProducts(ctx.db, as(ROLE_KEYS.CONTENT_MANAGER)),
    ).resolves.toBeDefined();

    await expect(
      listStock(ctx.db, as(ROLE_KEYS.CONTENT_MANAGER)),
    ).rejects.toThrow(ForbiddenError);
  });

  it("REFUSES customer support the ability to refund or reprice", () => {
    // The most-phished, highest-turnover role in any commerce business. It must
    // not be one compromised laptop away from arbitrary refunds.
    const perms = permissionsForRoles([ROLE_KEYS.CUSTOMER_SUPPORT]);
    expect(perms.has(PERMISSIONS.ORDER_READ)).toBe(true);
    expect(perms.has(PERMISSIONS.ORDER_REFUND)).toBe(false);
    expect(perms.has(PERMISSIONS.PRODUCT_WRITE)).toBe(false);
    expect(perms.has(PERMISSIONS.INVENTORY_ADJUST)).toBe(false);
  });

  it("REFUSES an unauthenticated caller outright", async () => {
    await expect(listProducts(ctx.db, null)).rejects.toThrow(UnauthenticatedError);
    await expect(listStock(ctx.db, null)).rejects.toThrow(UnauthenticatedError);
    await expect(catalogueStats(ctx.db, null)).rejects.toThrow(UnauthenticatedError);
    await expect(
      getProductDetail(ctx.db, null, "aria-wool-wrap-coat"),
    ).rejects.toThrow(UnauthenticatedError);
  });

  it("lets an inventory manager read stock but NOT write products", () => {
    const perms = permissionsForRoles([ROLE_KEYS.INVENTORY_MANAGER]);
    expect(perms.has(PERMISSIONS.INVENTORY_READ)).toBe(true);
    expect(perms.has(PERMISSIONS.PRODUCT_WRITE)).toBe(false);
  });
});

/* ── The catalogue itself ───────────────────────────────────────────────────*/

describe("catalogue", () => {
  const admin = as(ROLE_KEYS.ADMINISTRATOR);

  it("migrates every catalogue product into its sellable variants", async () => {
    const stats = await catalogueStats(ctx.db, admin);
    expect(stats.products).toBe(EXPECTED_PRODUCTS);
    expect(stats.variants).toBe(EXPECTED_VARIANTS);
    expect(stats.unitsOnHand).toBeGreaterThan(0);
  });

  it("gives every variant a unique SKU and its own stock", async () => {
    const p = await getProductDetail(ctx.db, admin, "aria-wool-wrap-coat");
    expect(p).not.toBeNull();
    expect(p!.variants.length).toBeGreaterThan(1);

    const skus = p!.variants.map((v) => v.sku);
    expect(new Set(skus).size).toBe(skus.length); // no duplicates
    expect(skus[0]).toMatch(/^TC-\d{3}-[A-Z0-9]+-[A-Z]{3}$/);

    for (const v of p!.variants) {
      expect(v.priceMinor).toBeGreaterThan(0);
      expect(v.onHand).toBeGreaterThanOrEqual(0);
    }
  });

  it("searches by name", async () => {
    const list = await listProducts(ctx.db, admin, { query: "Aria" });
    expect(list.rows.length).toBeGreaterThanOrEqual(1);
    expect(list.rows[0]!.name).toContain("Aria");
  });

  it("paginates without losing or repeating rows", async () => {
    const p1 = await listProducts(ctx.db, admin, { page: 1, perPage: 10 });
    const p2 = await listProducts(ctx.db, admin, { page: 2, perPage: 10 });
    expect(p1.rows).toHaveLength(10);
    expect(p1.pageCount).toBe(Math.ceil(EXPECTED_PRODUCTS / 10));

    const overlap = p1.rows.filter((a) => p2.rows.some((b) => b.id === a.id));
    expect(overlap).toHaveLength(0);
  });

  it("returns null for a product that does not exist", async () => {
    expect(await getProductDetail(ctx.db, admin, "no-such-product")).toBeNull();
  });

  it("sorts stock most-urgent-first", async () => {
    const rows = await listStock(ctx.db, admin, { limit: 50 });
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i]!.available).toBeGreaterThanOrEqual(rows[i - 1]!.available);
    }
  });

  it("is idempotent — re-seeding does not duplicate variants", async () => {
    await seedCatalog(ctx.db);
    const stats = await catalogueStats(ctx.db, admin);
    expect(stats.products).toBe(EXPECTED_PRODUCTS);
    expect(stats.variants).toBe(EXPECTED_VARIANTS);
  });
});

/* ── Money ──────────────────────────────────────────────────────────────────*/

describe("BDT pricing", () => {
  it("maps USD onto a realistic premium band, in integer minor units", () => {
    // A straight FX conversion would price the coat at ~106,800 BDT and make
    // unsecured cash-on-delivery reckless.
    expect(usdToBdtMinor(890)).toBe(1_070_000); // ৳10,700
    expect(usdToBdtMinor(160)).toBe(190_000); // ৳1,900
    expect(usdToBdtMinor(1290)).toBe(1_550_000); // ৳15,500
  });

  it("always yields whole poisha — never a float", () => {
    for (const usd of [160, 333, 520, 777, 890, 1290]) {
      const minor = usdToBdtMinor(usd);
      expect(Number.isInteger(minor)).toBe(true);
    }
  });
});

/* ── The guarantee ──────────────────────────────────────────────────────────*/

describe("overselling", () => {
  it("is REFUSED by Postgres, not merely by application code", async () => {
    const rows = await ctx.db.select().from(inventory).limit(1);
    const row = rows[0]!;

    // Write directly to the database, bypassing every guard in the app.
    await expect(
      ctx.client.query(`update inventory set reserved = $1 where variant_id = $2`, [
        row.onHand + 1,
        row.variantId,
      ]),
    ).rejects.toThrow(/inventory_no_oversell/);
  });

  it("refuses negative stock too", async () => {
    const rows = await ctx.db.select().from(inventory).limit(1);
    const row = rows[0]!;
    // Postgres rejects this — though via inventory_no_oversell rather than the
    // positivity check, because reserved (0) > -1 trips first. Which constraint
    // fires is an implementation detail; that the write is REFUSED is the point.
    await expect(
      ctx.client.query(`update inventory set on_hand = -1 where variant_id = $1`, [
        row.variantId,
      ]),
    ).rejects.toThrow(/violates check constraint/);
  });
});
