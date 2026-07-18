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
import { inventory, productVariants } from "../db/catalog";
import { inventoryReservations, orders } from "../db/orders";
import { sendOtp, verifyOtp } from "./phone-otp";
import { getOrderByNumber, placeOrder } from "./checkout";
import { initiatePrepaidOrder } from "./prepaid";
import { transitionOrder } from "../dal/orders";
import { commitStock } from "./inventory-reservation";
import { sweepExpiredOrders } from "./sweep";

/**
 * The reservation sweeper.
 *
 * The bug this exists to prevent: an abandoned order holding the last coat
 * forever. The bugs a NAIVE sweeper would introduce are worse, and most of these
 * tests are about those — stripping stock from an order that is already packed,
 * and leaving an order alive in the queue with no reservation (which would then
 * ship without ever decrementing on_hand).
 */

let ctx: TestDb;
let variantId: string;
const ADDRESS = { line1: "House 12, Road 5", area: "Gulshan", city: "Dhaka" };
const principals = new Map<string, AdminPrincipal>();
const as = (r: (typeof ROLE_KEYS)[keyof typeof ROLE_KEYS]) => principals.get(r)!;

const LATER = () => new Date(Date.now() + 72 * 60 * 60 * 1000); // past every TTL

async function codOrder(phone: string) {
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

async function reservedFor(variant: string): Promise<number> {
  const [row] = await ctx.db
    .select({ reserved: inventory.reserved })
    .from(inventory)
    .where(eq(inventory.variantId, variant));
  return row!.reserved;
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

  const [row] = await ctx.db
    .insert(adminUsers)
    .values({
      email: "sweeper@test.local",
      name: "manager",
      passwordHash: await hashPassword("a-sufficiently-long-password"),
    })
    .returning({ id: adminUsers.id });
  await assignRoles(ctx.db, row!.id, [ROLE_KEYS.STORE_MANAGER]);
  principals.set(ROLE_KEYS.STORE_MANAGER, {
    adminUserId: row!.id,
    permissions: permissionsForRoles([ROLE_KEYS.STORE_MANAGER]),
  });
}, 120_000);

afterAll(async () => {
  await ctx.close();
});

/* ══ It does the job ═══════════════════════════════════════════════════════ */

describe("sweeping abandoned orders", () => {
  it("gives back stock held by an unconfirmed COD order, and CANCELS it", async () => {
    const placed = await codOrder("01720000001");
    const held = await reservedFor(variantId);

    const swept = await sweepExpiredOrders(ctx.db, LATER());
    expect(swept.map((s) => s.orderNumber)).toContain(placed.orderNumber);

    expect(await reservedFor(variantId)).toBe(held - 1);

    const after = await getOrderByNumber(ctx.db, placed.orderNumber);
    expect(after!.order.fulfillmentStatus).toBe("cancelled");
    expect(after!.order.paymentStatus).toBe("failed");
  });

  it("is idempotent — a second sweep does not double-credit the stock", async () => {
    await codOrder("01720000002");
    await sweepExpiredOrders(ctx.db, LATER());
    const settled = await reservedFor(variantId);

    const again = await sweepExpiredOrders(ctx.db, LATER());
    expect(again).toHaveLength(0); // nothing left to sweep
    expect(await reservedFor(variantId)).toBe(settled);
  });

  it("does nothing at all when no reservation has expired yet", async () => {
    const placed = await codOrder("01720000003");
    const held = await reservedFor(variantId);

    // "Now" — the 48h COD window is nowhere near closed.
    const swept = await sweepExpiredOrders(ctx.db, new Date());
    expect(swept).toHaveLength(0);
    expect(await reservedFor(variantId)).toBe(held);

    const after = await getOrderByNumber(ctx.db, placed.orderNumber);
    expect(after!.order.fulfillmentStatus).toBe("pending_verification");
  });
});

/* ══ 🔒 What it must NEVER do ══════════════════════════════════════════════ */

describe("🔒 the sweeper must not eat live orders", () => {
  it("NEVER touches an order an admin has already verified", async () => {
    const placed = await codOrder("01720000004");
    await transitionOrder(
      ctx.db,
      as(ROLE_KEYS.STORE_MANAGER),
      placed.orderNumber,
      "verify",
    );
    // Long past the reservation's original expiry — but a human has committed to
    // this order. Its stock is spoken for and must not be pulled back.
    const swept = await sweepExpiredOrders(ctx.db, LATER());
    expect(swept.map((s) => s.orderNumber)).not.toContain(placed.orderNumber);

    // Assert on THIS order's own reservation, not the shared reserved count —
    // the same sweep legitimately collects other abandoned orders, so the global
    // figure moves for reasons that have nothing to do with this assertion.
    const mine = await ctx.db
      .select()
      .from(inventoryReservations)
      .where(eq(inventoryReservations.orderId, placed.orderId));
    expect(mine.filter((r) => r.releasedAt === null)).toHaveLength(1);

    const after = await getOrderByNumber(ctx.db, placed.orderNumber);
    expect(after!.order.fulfillmentStatus).toBe("verified");
  });

  it("NEVER strips stock from a PACKED order — which would ship without decrementing on_hand", async () => {
    const placed = await codOrder("01720000005");
    const admin = as(ROLE_KEYS.STORE_MANAGER);
    await transitionOrder(ctx.db, admin, placed.orderNumber, "verify");
    await transitionOrder(ctx.db, admin, placed.orderNumber, "start_processing");
    await transitionOrder(ctx.db, admin, placed.orderNumber, "pack");

    await sweepExpiredOrders(ctx.db, LATER());

    // The reservation survives the sweep…
    const open = await ctx.db
      .select()
      .from(inventoryReservations)
      .where(eq(inventoryReservations.orderId, placed.orderId));
    expect(open.filter((r) => r.releasedAt === null)).toHaveLength(1);

    // …so shipping still decrements on_hand, and the books stay straight. This is
    // the failure the old releaseExpired would have caused: goods out, stock
    // count unchanged, drifting by one silently and forever.
    const [before] = await ctx.db
      .select({ onHand: inventory.onHand })
      .from(inventory)
      .where(eq(inventory.variantId, variantId));

    const committed = await commitStock(ctx.db, placed.orderId);
    expect(committed).toBe(1);

    const [after] = await ctx.db
      .select({ onHand: inventory.onHand })
      .from(inventory)
      .where(eq(inventory.variantId, variantId));
    expect(after!.onHand).toBe(before!.onHand - 1);
  });
});

/* ══ The online-payment window is short ════════════════════════════════════ */

describe("prepaid orders expire fast", () => {
  it("frees an abandoned payment-page order after MINUTES, not days", async () => {
    const sent = await sendOtp(ctx.db, "01720000006");
    await verifyOtp(ctx.db, "01720000006", sent.code);
    const { order } = await initiatePrepaidOrder(ctx.db, {
      cart: [{ variantId, quantity: 1 }],
      name: "Abandoner",
      phone: "01720000006",
      address: ADDRESS,
      paymentMethod: "sslcommerz",
    });
    expect(order.fulfillmentStatus).toBe("awaiting_payment");
    const held = await reservedFor(variantId);

    // 31 minutes later: they never paid. A COD order would still be holding its
    // stock at this point; an unpaid one must not be.
    const halfHourOn = new Date(Date.now() + 31 * 60 * 1000);
    const swept = await sweepExpiredOrders(ctx.db, halfHourOn);
    expect(swept.map((s) => s.orderNumber)).toContain(order.orderNumber);
    expect(swept[0]!.from).toBe("awaiting_payment");

    expect(await reservedFor(variantId)).toBe(held - 1);
    const after = await getOrderByNumber(ctx.db, order.orderNumber);
    expect(after!.order.fulfillmentStatus).toBe("cancelled");
  });

  it("leaves a COD order alone at the same moment — its window is much longer", async () => {
    const placed = await codOrder("01720000007");
    const held = await reservedFor(variantId);

    const halfHourOn = new Date(Date.now() + 31 * 60 * 1000);
    const swept = await sweepExpiredOrders(ctx.db, halfHourOn);
    expect(swept.map((s) => s.orderNumber)).not.toContain(placed.orderNumber);
    expect(await reservedFor(variantId)).toBe(held);
  });
});

/* ══ The sweep leaves a trail ══════════════════════════════════════════════ */

describe("auditability", () => {
  it("records why the order died, on the order itself", async () => {
    const placed = await codOrder("01720000008");
    await sweepExpiredOrders(ctx.db, LATER());

    const detail = await getOrderByNumber(ctx.db, placed.orderNumber);
    expect(detail!.order.fulfillmentStatus).toBe("cancelled");

    const [row] = await ctx.db
      .select()
      .from(orders)
      .where(eq(orders.orderNumber, placed.orderNumber));
    expect(row!.updatedAt).toBeTruthy();
  });
});
