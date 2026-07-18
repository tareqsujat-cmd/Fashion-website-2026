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
import { orderEvents, payments } from "../db/orders";
import { sendOtp, verifyOtp } from "../orders/phone-otp";
import { getOrderByNumber, type PlaceOrderInput } from "../orders/checkout";
import { initiatePrepaidOrder, settlePrepaidOrder } from "../orders/prepaid";
import { transitionOrder } from "../dal/orders";
import { getProvider, usingRealGateway } from "./registry";
import { fakeProvider } from "./fake";
import { codProvider } from "./cod";
import { PaymentError, isPrepaid, type CallbackResult } from "./provider";
import { signFakeCallback } from "./signing";

/**
 * The prepaid (online) lifecycle, proven end-to-end against the FAKE gateway.
 *
 * The real SSLCommerz client cannot be exercised here (no credentials, no
 * network), so it stays quarantined. Everything AROUND it — the awaiting_payment
 * state, stock held during the redirect, the signed callback, settlement,
 * idempotency, amount re-checks, and the refusal to let an admin fake a payment
 * — is what these tests lock down.
 */

// signing.ts reads this lazily at call time, so setting it here is sufficient.
process.env["PAYMENTS_SIGNING_SECRET"] = "test-secret-at-least-16-chars-long";

let ctx: TestDb;
let variantId: string;

const ADDRESS = { line1: "House 12, Road 5", area: "Gulshan", city: "Dhaka" };

async function verifiedPhone(phone: string): Promise<void> {
  const sent = await sendOtp(ctx.db, phone);
  await verifyOtp(ctx.db, phone, sent.code);
}

function onlineInput(phone: string): PlaceOrderInput {
  return {
    cart: [{ variantId, quantity: 1 }],
    name: "Online Buyer",
    phone,
    address: ADDRESS,
    paymentMethod: "sslcommerz",
  };
}

/** Build the signed callback params the fake gateway would post back. */
function fakeCallback(
  orderNumber: string,
  amountMinor: number,
  outcome: "succeeded" | "cancelled",
  gatewayRef: string,
): Record<string, string> {
  const sig = signFakeCallback({ orderNumber, outcome, amountMinor, gatewayRef });
  return {
    order: orderNumber,
    outcome,
    amount: String(amountMinor),
    ref: gatewayRef,
    sig,
  };
}

const principals = new Map<string, AdminPrincipal>();
const as = (role: (typeof ROLE_KEYS)[keyof typeof ROLE_KEYS]) => principals.get(role)!;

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

  for (const role of [ROLE_KEYS.ADMINISTRATOR, ROLE_KEYS.STORE_MANAGER]) {
    const [row] = await ctx.db
      .insert(adminUsers)
      .values({
        email: `${role}@pay.local`,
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

/* ══ The abstraction ═══════════════════════════════════════════════════════ */

describe("provider registry", () => {
  it("resolves the online method to the FAKE provider when no real creds exist", () => {
    // The whole safety story: tests and local runs cannot touch the network, and
    // production cannot accidentally ship the fake.
    expect(usingRealGateway()).toBe(false);
    expect(getProvider("sslcommerz")).toBe(fakeProvider);
  });

  it("classifies COD as postpaid and the online method as prepaid", () => {
    expect(codProvider.timing).toBe("postpaid");
    expect(isPrepaid(codProvider)).toBe(false);
    expect(isPrepaid(fakeProvider)).toBe(true);
  });

  it("refuses methods that are not implemented", () => {
    expect(() => getProvider("bkash")).toThrow(PaymentError);
    expect(() => getProvider("bank_transfer")).toThrow(PaymentError);
  });
});

/* ══ Initiate ══════════════════════════════════════════════════════════════ */

describe("initiatePrepaidOrder", () => {
  it("creates the order in awaiting_payment, holds stock, and returns a gateway URL", async () => {
    await verifiedPhone("01710000001");

    const [before] = await ctx.db
      .select({ reserved: inventory.reserved })
      .from(inventory)
      .where(eq(inventory.variantId, variantId));

    const { order, redirectUrl, gatewayRef } = await initiatePrepaidOrder(
      ctx.db,
      onlineInput("01710000001"),
    );

    expect(order.fulfillmentStatus).toBe("awaiting_payment");
    expect(order.paymentMethod).toBe("sslcommerz");
    expect(order.paymentTiming).toBe("prepaid");
    expect(order.codAmountMinor).toBe(0);
    expect(redirectUrl).toContain("/api/payments/fake");
    expect(gatewayRef).toBeTruthy();

    // Stock is held during the redirect — the item cannot be oversold meanwhile.
    const [after] = await ctx.db
      .select({ reserved: inventory.reserved })
      .from(inventory)
      .where(eq(inventory.variantId, variantId));
    expect(after!.reserved).toBe(before!.reserved + 1);

    // A `due` payment attempt was recorded (append-only ledger).
    const rows = await ctx.db
      .select()
      .from(payments)
      .where(eq(payments.orderId, order.orderId));
    expect(rows).toHaveLength(1);
    expect(rows[0]!.status).toBe("due");
    expect(rows[0]!.reference).toBe(gatewayRef);
  });
});

/* ══ Settle: success ═══════════════════════════════════════════════════════ */

describe("settlePrepaidOrder — payment succeeds", () => {
  it("moves the order into the confirmation queue, marks it paid, keeps stock held", async () => {
    await verifiedPhone("01710000002");
    const { order, gatewayRef } = await initiatePrepaidOrder(
      ctx.db,
      onlineInput("01710000002"),
    );

    const [held] = await ctx.db
      .select({ reserved: inventory.reserved })
      .from(inventory)
      .where(eq(inventory.variantId, variantId));

    const result = await fakeProvider.parseCallback!(
      fakeCallback(order.orderNumber, order.totalMinor, "succeeded", gatewayRef),
    );
    const settled = await settlePrepaidOrder(ctx.db, result);

    expect(settled.outcome).toBe("succeeded");
    expect(settled.status).toBe("pending_verification");
    expect(settled.alreadySettled).toBe(false);

    const found = await getOrderByNumber(ctx.db, order.orderNumber);
    expect(found!.order.fulfillmentStatus).toBe("pending_verification");
    expect(found!.order.paymentStatus).toBe("paid");
    expect(found!.order.advancePaidMinor).toBe(order.totalMinor);
    expect(found!.order.codAmountMinor).toBe(0);

    // Paying does NOT release stock — a paid order is very much still live.
    const [after] = await ctx.db
      .select({ reserved: inventory.reserved })
      .from(inventory)
      .where(eq(inventory.variantId, variantId));
    expect(after!.reserved).toBe(held!.reserved);

    // A terminal `paid` payment row was appended alongside the earlier `due`.
    const rows = await ctx.db
      .select()
      .from(payments)
      .where(eq(payments.orderId, found!.order.id));
    expect(rows.map((r) => r.status).sort()).toEqual(["due", "paid"]);

    // A system-authored event records the settlement.
    const events = await ctx.db
      .select()
      .from(orderEvents)
      .where(eq(orderEvents.orderId, found!.order.id));
    expect(events.some((e) => e.toStatus === "pending_verification" && e.actorType === "system")).toBe(true);
  });

  it("is IDEMPOTENT — a duplicate callback (redirect + IPN) settles exactly once", async () => {
    await verifiedPhone("01710000003");
    const { order, gatewayRef } = await initiatePrepaidOrder(
      ctx.db,
      onlineInput("01710000003"),
    );
    const cb = fakeCallback(order.orderNumber, order.totalMinor, "succeeded", gatewayRef);

    const first = await settlePrepaidOrder(ctx.db, await fakeProvider.parseCallback!(cb));
    const second = await settlePrepaidOrder(ctx.db, await fakeProvider.parseCallback!(cb));

    expect(first.alreadySettled).toBe(false);
    expect(second.alreadySettled).toBe(true);
    expect(second.status).toBe("pending_verification");

    // Exactly one terminal payment row, not two.
    const paid = (
      await ctx.db.select().from(payments).where(eq(payments.orderId, order.orderId))
    ).filter((r) => r.status === "paid");
    expect(paid).toHaveLength(1);
  });
});

/* ══ Settle: failure ═══════════════════════════════════════════════════════ */

describe("settlePrepaidOrder — payment fails / is cancelled", () => {
  it("cancels the order and RELEASES its stock", async () => {
    await verifiedPhone("01710000004");
    const { order, gatewayRef } = await initiatePrepaidOrder(
      ctx.db,
      onlineInput("01710000004"),
    );

    const [held] = await ctx.db
      .select({ reserved: inventory.reserved })
      .from(inventory)
      .where(eq(inventory.variantId, variantId));

    const result = await fakeProvider.parseCallback!(
      fakeCallback(order.orderNumber, order.totalMinor, "cancelled", gatewayRef),
    );
    const settled = await settlePrepaidOrder(ctx.db, result);

    expect(settled.status).toBe("cancelled");

    const found = await getOrderByNumber(ctx.db, order.orderNumber);
    expect(found!.order.fulfillmentStatus).toBe("cancelled");
    expect(found!.order.paymentStatus).toBe("failed");

    // Abandoned at the gateway → the coat goes back on the shelf.
    const [after] = await ctx.db
      .select({ reserved: inventory.reserved })
      .from(inventory)
      .where(eq(inventory.variantId, variantId));
    expect(after!.reserved).toBe(held!.reserved - 1);
  });
});

/* ══ Authenticity and amount ═══════════════════════════════════════════════ */

describe("callback authenticity", () => {
  it("REJECTS a forged callback whose signature does not verify", async () => {
    await verifiedPhone("01710000005");
    const { order, gatewayRef } = await initiatePrepaidOrder(
      ctx.db,
      onlineInput("01710000005"),
    );

    const forged = fakeCallback(order.orderNumber, order.totalMinor, "succeeded", gatewayRef);
    forged["sig"] = "deadbeef".repeat(8); // tampered

    await expect(fakeProvider.parseCallback!(forged)).rejects.toMatchObject({
      code: "bad_signature",
    });

    // The order never moved — a forged "paid" changed nothing.
    const found = await getOrderByNumber(ctx.db, order.orderNumber);
    expect(found!.order.fulfillmentStatus).toBe("awaiting_payment");
  });

  it("REJECTS a validly-signed callback whose amount differs from the order", async () => {
    await verifiedPhone("01710000006");
    const { order, gatewayRef } = await initiatePrepaidOrder(
      ctx.db,
      onlineInput("01710000006"),
    );

    // A callback correctly signed for the WRONG amount. The signature verifies,
    // but settlement must still refuse it against the order's recorded total.
    const wrong = order.totalMinor - 100;
    const result: CallbackResult = await fakeProvider.parseCallback!(
      fakeCallback(order.orderNumber, wrong, "succeeded", gatewayRef),
    );

    await expect(settlePrepaidOrder(ctx.db, result)).rejects.toMatchObject({
      code: "amount_mismatch",
    });

    const found = await getOrderByNumber(ctx.db, order.orderNumber);
    expect(found!.order.fulfillmentStatus).toBe("awaiting_payment");
  });
});

/* ══ The admin cannot fake a payment ═══════════════════════════════════════ */

describe("payment events are system-only", () => {
  it("BARS even a super-admin from posting a payment result through the transition endpoint", async () => {
    await verifiedPhone("01710000007");
    const { order } = await initiatePrepaidOrder(ctx.db, onlineInput("01710000007"));

    // A logged-in admin with every permission still cannot mark it paid — that
    // outcome may only arrive via the gateway callback.
    await expect(
      transitionOrder(ctx.db, as(ROLE_KEYS.ADMINISTRATOR), order.orderNumber, "payment_succeeded"),
    ).rejects.toThrow(/payment system/i);

    const found = await getOrderByNumber(ctx.db, order.orderNumber);
    expect(found!.order.fulfillmentStatus).toBe("awaiting_payment");
  });
});
