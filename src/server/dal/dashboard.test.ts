import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asc, eq } from "drizzle-orm";
import { createTestDb } from "../db/testing";
import type { TestDb } from "../db/testing";
import { seedRbac, assignRoles } from "../auth/seed";
import { seedCatalog } from "../catalog/seed-catalog";
import { hashPassword } from "../auth/password";
import { ROLE_KEYS, permissionsForRoles } from "../auth/rbac";
import type { AdminPrincipal } from "../auth/rbac";
import { adminUsers } from "../db/schema";
import { productVariants } from "../db/catalog";
import { orders } from "../db/orders";
import { sendOtp, verifyOtp } from "../orders/phone-otp";
import { placeOrder } from "../orders/checkout";
import { UnauthenticatedError } from "../auth/rbac";
import { dashboardStats, topProducts } from "./dashboard";
import { listOrders } from "./orders";

/**
 * The overview numbers, and paging.
 *
 * The assertion that matters most: BOOKED and COLLECTED must not be the same
 * number. A cash-on-delivery dashboard that counts an undelivered order as
 * revenue is how a shop convinces itself it is twice its real size.
 */

let ctx: TestDb;
let variantId: string;
const ADDRESS = { line1: "House 12, Road 5", area: "Gulshan", city: "Dhaka" };
const principals = new Map<string, AdminPrincipal>();
const as = (r: (typeof ROLE_KEYS)[keyof typeof ROLE_KEYS]) => principals.get(r)!;

async function order(phone: string, name = "Buyer") {
  const sent = await sendOtp(ctx.db, phone);
  await verifyOtp(ctx.db, phone, sent.code);
  return placeOrder(ctx.db, {
    cart: [{ variantId, quantity: 1 }],
    name,
    phone,
    address: ADDRESS,
    paymentMethod: "cod",
  });
}

beforeAll(async () => {
  ctx = await createTestDb();
  await seedRbac(ctx.db);
  await seedCatalog(ctx.db);
  const [v] = await ctx.db
    .select({ id: productVariants.id })
    .from(productVariants)
    .orderBy(asc(productVariants.priceMinor))
    .limit(1);
  variantId = v!.id;

  for (const role of [ROLE_KEYS.ADMINISTRATOR, ROLE_KEYS.INVENTORY_MANAGER]) {
    const [row] = await ctx.db
      .insert(adminUsers)
      .values({
        email: `${role}@dash.local`,
        name: role,
        passwordHash: await hashPassword("a-sufficiently-long-password"),
      })
      .returning({ id: adminUsers.id });
    await assignRoles(ctx.db, row!.id, [role]);
    principals.set(role, {
      adminUserId: row!.id,
      permissions: permissionsForRoles([role]),
    });
  }
}, 120_000);

afterAll(async () => {
  await ctx.close();
});

/* ══ Permissions ═══════════════════════════════════════════════════════════ */

describe("🔒 analytics is permissioned", () => {
  it("refuses a caller with no principal", async () => {
    await expect(dashboardStats(ctx.db, null)).rejects.toThrow(UnauthenticatedError);
    await expect(topProducts(ctx.db, null)).rejects.toThrow(UnauthenticatedError);
  });

  it("refuses a role without analytics:read", async () => {
    // The inventory manager can count stock but has no business seeing revenue.
    await expect(
      dashboardStats(ctx.db, as(ROLE_KEYS.INVENTORY_MANAGER)),
    ).rejects.toThrow();
  });
});

/* ══ Booked is not collected ═══════════════════════════════════════════════ */

describe("booked vs collected", () => {
  it("counts a placed COD order as BOOKED but NOT as revenue", async () => {
    const admin = as(ROLE_KEYS.ADMINISTRATOR);
    const before = await dashboardStats(ctx.db, admin);

    const placed = await order("01740000001");

    const after = await dashboardStats(ctx.db, admin);

    // Booked went up by the ORDER TOTAL — which is the garment plus delivery,
    // not the shelf price. (An earlier version of this test asserted the variant
    // price and failed by exactly the ৳80 delivery fee.)
    expect(after.bookedTodayMinor).toBe(before.bookedTodayMinor + placed.totalMinor);
    expect(after.ordersToday).toBe(before.ordersToday + 1);

    // …but not a taka of revenue, because nobody has paid anything yet.
    expect(after.revenueAllMinor).toBe(before.revenueAllMinor);
  });

  it("counts it as revenue ONLY once the cash is collected", async () => {
    const admin = as(ROLE_KEYS.ADMINISTRATOR);
    const placed = await order("01740000002");
    const before = await dashboardStats(ctx.db, admin);

    // The courier handed over the cash.
    await ctx.db
      .update(orders)
      .set({ paymentStatus: "collected" })
      .where(eq(orders.id, placed.orderId));

    const after = await dashboardStats(ctx.db, admin);
    expect(after.revenueAllMinor).toBe(before.revenueAllMinor + placed.totalMinor);
  });

  it("excludes cancelled orders from booked sales", async () => {
    const admin = as(ROLE_KEYS.ADMINISTRATOR);
    const placed = await order("01740000003");
    const withIt = await dashboardStats(ctx.db, admin);

    await ctx.db
      .update(orders)
      .set({ fulfillmentStatus: "cancelled" })
      .where(eq(orders.id, placed.orderId));

    const without = await dashboardStats(ctx.db, admin);
    expect(without.bookedTodayMinor).toBe(withIt.bookedTodayMinor - placed.totalMinor);
  });
});

/* ══ The RTO rate — the COD metric that matters ════════════════════════════ */

describe("refused-at-the-door rate", () => {
  it("is 0 when nothing has reached a door — not a fake percentage", async () => {
    const fresh = await createTestDb();
    await seedRbac(fresh.db);
    await seedCatalog(fresh.db);
    const [row] = await fresh.db
      .insert(adminUsers)
      .values({
        email: "a@b.local",
        name: "a",
        passwordHash: await hashPassword("a-sufficiently-long-password"),
      })
      .returning({ id: adminUsers.id });
    await assignRoles(fresh.db, row!.id, [ROLE_KEYS.ADMINISTRATOR]);
    const p = {
      adminUserId: row!.id,
      permissions: permissionsForRoles([ROLE_KEYS.ADMINISTRATOR]),
    };

    const s = await dashboardStats(fresh.db, p);
    expect(s.rtoRatePct).toBe(0);
    expect(s.deliveredCount).toBe(0);
    await fresh.close();
  }, 60_000);

  it("computes refusals as a share of everything that reached a door", async () => {
    const admin = as(ROLE_KEYS.ADMINISTRATOR);

    const a = await order("01740000010");
    const b = await order("01740000011");
    const c = await order("01740000012");

    // Two delivered, one refused at the door → 1 of 3 = 33%.
    await ctx.db
      .update(orders)
      .set({ fulfillmentStatus: "delivered" })
      .where(eq(orders.id, a.orderId));
    await ctx.db
      .update(orders)
      .set({ fulfillmentStatus: "delivered" })
      .where(eq(orders.id, b.orderId));
    await ctx.db
      .update(orders)
      .set({ fulfillmentStatus: "rto" })
      .where(eq(orders.id, c.orderId));

    const s = await dashboardStats(ctx.db, admin);
    expect(s.rtoCount).toBe(1);
    expect(s.deliveredCount).toBe(2);
    expect(s.rtoRatePct).toBe(33);
  });
});

/* ══ Repeat customers, top products ════════════════════════════════════════ */

describe("customers and products", () => {
  it("counts a buyer who ordered twice as a repeat customer", async () => {
    const admin = as(ROLE_KEYS.ADMINISTRATOR);
    const before = await dashboardStats(ctx.db, admin);

    await order("01740000020");
    await order("01740000020"); // same phone, second order

    const after = await dashboardStats(ctx.db, admin);
    expect(after.repeatCustomers).toBe(before.repeatCustomers + 1);
  });

  it("ranks best sellers by units actually sold", async () => {
    const top = await topProducts(ctx.db, as(ROLE_KEYS.ADMINISTRATOR), 5);
    expect(top.length).toBeGreaterThan(0);
    expect(top[0]!.units).toBeGreaterThan(0);
    // Sorted descending.
    for (let i = 1; i < top.length; i++) {
      expect(top[i - 1]!.units).toBeGreaterThanOrEqual(top[i]!.units);
    }
  });
});

/* ══ Paging ════════════════════════════════════════════════════════════════ */

describe("cursor pagination", () => {
  it("walks every order exactly once, with no repeats and no gaps", async () => {
    const admin = as(ROLE_KEYS.ADMINISTRATOR);

    const seen: string[] = [];
    let cursor: string | undefined;
    for (let guard = 0; guard < 20; guard++) {
      const page = await listOrders(ctx.db, admin, {
        limit: 5,
        ...(cursor ? { cursor } : {}),
      });
      seen.push(...page.rows.map((r) => r.orderNumber));
      if (!page.nextCursor) break;
      cursor = page.nextCursor;
    }

    const all = await ctx.db.select({ n: orders.orderNumber }).from(orders);
    expect(seen).toHaveLength(all.length); // nothing skipped
    expect(new Set(seen).size).toBe(seen.length); // nothing seen twice
  });

  it("finds an order by number, by customer name, and by phone", async () => {
    const admin = as(ROLE_KEYS.ADMINISTRATOR);
    const placed = await order("01740000030", "Farhana Rahman");

    const byNumber = await listOrders(ctx.db, admin, { search: placed.orderNumber });
    expect(byNumber.rows.map((r) => r.orderNumber)).toContain(placed.orderNumber);

    const byName = await listOrders(ctx.db, admin, { search: "farhana" });
    expect(byName.rows.map((r) => r.orderNumber)).toContain(placed.orderNumber);

    const byPhone = await listOrders(ctx.db, admin, { search: "01740000030" });
    expect(byPhone.rows.map((r) => r.orderNumber)).toContain(placed.orderNumber);
  });

  it("treats a malformed cursor as the first page rather than erroring", async () => {
    const admin = as(ROLE_KEYS.ADMINISTRATOR);
    const page = await listOrders(ctx.db, admin, { cursor: "!!!not-a-cursor!!!" });
    expect(page.rows.length).toBeGreaterThan(0);
  });
});
