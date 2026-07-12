import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asc, eq } from "drizzle-orm";
import { createTestDb } from "../db/testing";
import type { TestDb } from "../db/testing";
import { assignRoles, seedRbac } from "../auth/seed";
import { adminUsers } from "../db/schema";
import { hashPassword } from "../auth/password";
import { seedCatalog } from "../catalog/seed-catalog";
import { inventory, productVariants } from "../db/catalog";
import {
  ForbiddenError,
  PERMISSIONS,
  ROLE_KEYS,
  UnauthenticatedError,
  permissionsForRoles,
} from "../auth/rbac";
import type { AdminPrincipal } from "../auth/rbac";
import { placeOrder } from "../orders/checkout";
import { sendOtp, verifyOtp } from "../orders/phone-otp";
import { InvalidTransitionError } from "../orders/state-machine";
import { getOrderDetail, listOrders, orderStats, transitionOrder } from "./orders";

let ctx: TestDb;
let variantId: string;

/**
 * A principal backed by a REAL admin row.
 *
 * An earlier version of this used a fabricated uuid, and Postgres rejected the
 * approval outright: orders.verified_by is a foreign key, so the database will
 * not record that a phantom approved a parcel. That was the schema being right
 * and the test being naive — an audit trail that can point at a non-existent
 * admin is not an audit trail.
 */
const principals = new Map<string, AdminPrincipal>();

async function makePrincipals() {
  for (const role of Object.values(ROLE_KEYS)) {
    const [row] = await ctx.db
      .insert(adminUsers)
      .values({
        email: `${role}@test.local`,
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
}

const as = (role: (typeof ROLE_KEYS)[keyof typeof ROLE_KEYS]): AdminPrincipal =>
  principals.get(role)!;

const ADDRESS = { line1: "House 12, Road 5", area: "Gulshan", city: "Dhaka" };

async function newOrder(phone: string) {
  const sent = await sendOtp(ctx.db, phone);
  await verifyOtp(ctx.db, phone, sent.code);
  return placeOrder(ctx.db, {
    cart: [{ variantId, quantity: 1 }],
    name: "Buyer",
    phone,
    address: ADDRESS,
    paymentMethod: "cod",
  });
}

beforeAll(async () => {
  ctx = await createTestDb();
  await seedRbac(ctx.db);
  await seedCatalog(ctx.db);
  await makePrincipals();
  const [v] = await ctx.db
    .select({ id: productVariants.id })
    .from(productVariants)
    .orderBy(asc(productVariants.sku))
    .limit(1);
  variantId = v!.id;
}, 120_000);

afterAll(async () => {
  await ctx.close();
});

/* ══ The security claim for orders ═════════════════════════════════════════ */

describe("🔒 who may approve an order", () => {
  it("REFUSES customer support the ability to approve a parcel for dispatch", async () => {
    // Support answers the phone. They must not be one compromised laptop away
    // from dispatching a high-value coat to an address of their choosing.
    const placed = await newOrder("01711000001");

    await expect(
      transitionOrder(
        ctx.db,
        as(ROLE_KEYS.CUSTOMER_SUPPORT),
        placed.orderNumber,
        "verify",
      ),
    ).rejects.toThrow(ForbiddenError);

    // …but they CAN read it, which is what answering the phone requires.
    await expect(
      getOrderDetail(ctx.db, as(ROLE_KEYS.CUSTOMER_SUPPORT), placed.orderNumber),
    ).resolves.not.toBeNull();
  });

  it("REFUSES customer support the ability to refund or approve", () => {
    const perms = permissionsForRoles([ROLE_KEYS.CUSTOMER_SUPPORT]);
    expect(perms.has(PERMISSIONS.ORDER_REFUND)).toBe(false);
    expect(perms.has(PERMISSIONS.ORDER_APPROVE)).toBe(false);
  });

  it("REFUSES an inventory manager the ability to approve", async () => {
    const placed = await newOrder("01711000002");
    await expect(
      transitionOrder(
        ctx.db,
        as(ROLE_KEYS.INVENTORY_MANAGER),
        placed.orderNumber,
        "verify",
      ),
    ).rejects.toThrow(ForbiddenError);
  });

  it("REFUSES an unauthenticated caller everything", async () => {
    await expect(listOrders(ctx.db, null)).rejects.toThrow(UnauthenticatedError);
    await expect(orderStats(ctx.db, null)).rejects.toThrow(UnauthenticatedError);
    await expect(
      transitionOrder(ctx.db, null, "TC-000000-0001", "verify"),
    ).rejects.toThrow(UnauthenticatedError);
  });

  it("LETS a store manager approve", async () => {
    const placed = await newOrder("01711000003");
    const to = await transitionOrder(
      ctx.db,
      as(ROLE_KEYS.STORE_MANAGER),
      placed.orderNumber,
      "verify",
      "Confirmed by phone",
    );
    expect(to).toBe("verified");
  });
});

/* ══ Stock follows the state ═══════════════════════════════════════════════ */

describe("stock follows the order state", () => {
  it("RELEASES reserved stock when an order is rejected", async () => {
    const placed = await newOrder("01711000004");

    const [held] = await ctx.db
      .select({ reserved: inventory.reserved })
      .from(inventory)
      .where(eq(inventory.variantId, variantId));

    await transitionOrder(
      ctx.db,
      as(ROLE_KEYS.STORE_MANAGER),
      placed.orderNumber,
      "reject",
      "Unreachable after three attempts",
    );

    const [freed] = await ctx.db
      .select({ reserved: inventory.reserved })
      .from(inventory)
      .where(eq(inventory.variantId, variantId));

    // The garment goes back on the shelf, because the state says so — not
    // because a caller remembered to do it.
    expect(freed!.reserved).toBe(held!.reserved - 1);
  });

  it("DECREMENTS on-hand only when the parcel actually ships", async () => {
    const placed = await newOrder("01711000005");
    const admin = as(ROLE_KEYS.STORE_MANAGER);

    await transitionOrder(ctx.db, admin, placed.orderNumber, "verify");
    await transitionOrder(ctx.db, admin, placed.orderNumber, "start_processing");
    await transitionOrder(ctx.db, admin, placed.orderNumber, "pack");

    const [before] = await ctx.db
      .select({ onHand: inventory.onHand, reserved: inventory.reserved })
      .from(inventory)
      .where(eq(inventory.variantId, variantId));

    await transitionOrder(ctx.db, admin, placed.orderNumber, "ship");

    const [after] = await ctx.db
      .select({ onHand: inventory.onHand, reserved: inventory.reserved })
      .from(inventory)
      .where(eq(inventory.variantId, variantId));

    expect(after!.onHand).toBe(before!.onHand - 1);
    expect(after!.reserved).toBe(before!.reserved - 1);
  });

  it("collects the cash only on delivery, and REFUSES to ship an unverified order", async () => {
    const placed = await newOrder("01711000006");
    const admin = as(ROLE_KEYS.STORE_MANAGER);

    // An unverified cash-on-delivery parcel is an unsecured loan. The state
    // machine will not do it, whatever the UI offers.
    await expect(
      transitionOrder(ctx.db, admin, placed.orderNumber, "ship"),
    ).rejects.toThrow(InvalidTransitionError);

    await transitionOrder(ctx.db, admin, placed.orderNumber, "verify");
    await transitionOrder(ctx.db, admin, placed.orderNumber, "start_processing");
    await transitionOrder(ctx.db, admin, placed.orderNumber, "pack");
    await transitionOrder(ctx.db, admin, placed.orderNumber, "ship");

    let d = await getOrderDetail(ctx.db, admin, placed.orderNumber);
    expect(d!.order.paymentStatus).toBe("due"); // shipped is not paid

    await transitionOrder(ctx.db, admin, placed.orderNumber, "deliver");
    d = await getOrderDetail(ctx.db, admin, placed.orderNumber);
    expect(d!.order.paymentStatus).toBe("collected"); // cash in hand
  });
});

/* ══ Revenue must not lie ══════════════════════════════════════════════════ */

describe("order stats", () => {
  it("counts revenue only once the cash was actually collected", async () => {
    const admin = as(ROLE_KEYS.STORE_MANAGER);
    const before = await orderStats(ctx.db, admin);

    // A freshly placed COD order is a hope, not income.
    const placed = await newOrder("01711000007");
    const afterPlace = await orderStats(ctx.db, admin);
    expect(afterPlace.revenueMinor).toBe(before.revenueMinor);
    expect(afterPlace.pending).toBe(before.pending + 1);

    // Only when the courier hands over the cash does it become revenue.
    await transitionOrder(ctx.db, admin, placed.orderNumber, "verify");
    await transitionOrder(ctx.db, admin, placed.orderNumber, "start_processing");
    await transitionOrder(ctx.db, admin, placed.orderNumber, "pack");
    await transitionOrder(ctx.db, admin, placed.orderNumber, "ship");
    await transitionOrder(ctx.db, admin, placed.orderNumber, "deliver");

    const afterDeliver = await orderStats(ctx.db, admin);
    expect(afterDeliver.revenueMinor).toBeGreaterThan(before.revenueMinor);
  });

  it("writes an audit row for every transition", async () => {
    const placed = await newOrder("01711000008");
    await transitionOrder(
      ctx.db,
      as(ROLE_KEYS.STORE_MANAGER),
      placed.orderNumber,
      "verify",
    );

    const { rows } = await ctx.client.query<{ n: string }>(
      `select count(*)::text as n
       from audit_logs where entity = 'order' and action = 'order.verify'`,
    );
    expect(Number(rows[0]!.n)).toBeGreaterThan(0);
  });
});
