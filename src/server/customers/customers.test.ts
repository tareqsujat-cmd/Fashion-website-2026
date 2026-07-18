import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asc, eq } from "drizzle-orm";
import { createTestDb } from "../db/testing";
import type { TestDb } from "../db/testing";
import { seedRbac } from "../auth/seed";
import { seedCatalog } from "../catalog/seed-catalog";
import { productVariants } from "../db/catalog";
import { customers } from "../db/schema";
import { orders } from "../db/orders";
import { sendOtp, verifyOtp } from "../orders/phone-otp";
import { placeOrder } from "../orders/checkout";
import { canViewOrder } from "../orders/access";
import { verifyLoginOtp, requestLoginOtp, CustomerAuthError } from "./auth";
import { resolveCustomer, revokeCustomerSession } from "./session";
import { listCustomerOrders } from "./orders";

/**
 * Customer accounts (Phase 4): passwordless phone-OTP login, guest-order
 * adoption, and the order-page access rules that close the IDOR.
 */

let ctx: TestDb;
let variantId: string;
const ADDRESS = { line1: "House 12, Road 5", area: "Gulshan", city: "Dhaka" };

async function loginWith(phone: string) {
  const sent = await requestLoginOtp(ctx.db, phone);
  return verifyLoginOtp(ctx.db, phone, sent.code);
}

async function placeGuestOrder(phone: string) {
  const sent = await sendOtp(ctx.db, phone);
  await verifyOtp(ctx.db, phone, sent.code);
  return placeOrder(ctx.db, {
    cart: [{ variantId, quantity: 1 }],
    name: "Guest Buyer",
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
}, 120_000);

afterAll(async () => {
  await ctx.close();
});

/* ══ Login ═════════════════════════════════════════════════════════════════ */

describe("phone-OTP login", () => {
  it("rejects a non-Bangladeshi number before sending anything", async () => {
    await expect(requestLoginOtp(ctx.db, "+14155550123")).rejects.toBeInstanceOf(
      CustomerAuthError,
    );
  });

  it("creates an account on first successful verification, and reuses it after", async () => {
    const first = await loginWith("01710000101");
    expect(first.isNewAccount).toBe(true);
    expect(first.customer.phone).toBe("+8801710000101");

    const second = await loginWith("01710000101");
    expect(second.isNewAccount).toBe(false);
    expect(second.customer.customerId).toBe(first.customer.customerId);

    // One account, not two.
    const rows = await ctx.db
      .select()
      .from(customers)
      .where(eq(customers.phone, "+8801710000101"));
    expect(rows).toHaveLength(1);
  });

  it("establishes a session that resolves back to the customer", async () => {
    const { token, customer } = await loginWith("01710000102");
    const resolved = await resolveCustomer(ctx.db, token);
    expect(resolved?.customerId).toBe(customer.customerId);

    // …and a revoked session resolves to nobody.
    await revokeCustomerSession(ctx.db, token);
    expect(await resolveCustomer(ctx.db, token)).toBeNull();
  });

  it("resolves an unknown or empty token to null", async () => {
    expect(await resolveCustomer(ctx.db, undefined)).toBeNull();
    expect(await resolveCustomer(ctx.db, "not-a-real-token")).toBeNull();
  });
});

/* ══ Guest-order adoption ══════════════════════════════════════════════════ */

describe("adopting past guest orders", () => {
  it("attaches prior guest orders placed on the same phone at first login", async () => {
    const phone = "01710000103";
    const guest = await placeGuestOrder(phone);

    // Placed as a guest: no owner yet.
    let [row] = await ctx.db
      .select({ customerId: orders.customerId })
      .from(orders)
      .where(eq(orders.orderNumber, guest.orderNumber));
    expect(row!.customerId).toBeNull();

    const { customer, linkedOrders } = await loginWith(phone);
    expect(linkedOrders).toBe(1);

    [row] = await ctx.db
      .select({ customerId: orders.customerId })
      .from(orders)
      .where(eq(orders.orderNumber, guest.orderNumber));
    expect(row!.customerId).toBe(customer.customerId);

    // And it now shows up in their history.
    const history = await listCustomerOrders(ctx.db, customer.customerId);
    expect(history.some((o) => o.orderNumber === guest.orderNumber)).toBe(true);
  });

  it("only adopts orders matching the account's phone, never someone else's", async () => {
    const mine = await placeGuestOrder("01710000104");
    const theirs = await placeGuestOrder("01710000105");

    const { customer } = await loginWith("01710000104");
    const history = await listCustomerOrders(ctx.db, customer.customerId);
    expect(history.some((o) => o.orderNumber === mine.orderNumber)).toBe(true);
    expect(history.some((o) => o.orderNumber === theirs.orderNumber)).toBe(false);
  });
});

/* ══ The IDOR is closed ════════════════════════════════════════════════════ */

describe("🔒 order-page access control", () => {
  const order = {
    customerId: "11111111-1111-1111-1111-111111111111",
    customerPhone: "+8801710000106",
    accessToken: "the-secret-capability-token",
  };

  it("DENIES a stranger who only guessed the order number", () => {
    expect(canViewOrder(order, {})).toBe(false);
    expect(canViewOrder(order, { customerId: "22222222-2222-2222-2222-222222222222" })).toBe(false);
    expect(canViewOrder(order, { token: "wrong-token" })).toBe(false);
  });

  it("ALLOWS the owner by account id", () => {
    expect(canViewOrder(order, { customerId: order.customerId })).toBe(true);
  });

  it("ALLOWS the owner by verified phone", () => {
    expect(canViewOrder(order, { customerPhone: order.customerPhone })).toBe(true);
  });

  it("ALLOWS a guest holding the capability token", () => {
    expect(canViewOrder(order, { token: order.accessToken })).toBe(true);
  });

  it("does not treat a null stored token as a wildcard", () => {
    // An order with no token must not be openable by passing an empty/absent one.
    const noToken = { ...order, accessToken: null };
    expect(canViewOrder(noToken, { token: "" })).toBe(false);
    expect(canViewOrder(noToken, {})).toBe(false);
  });
});

/* ══ trustPhone: a signed-in customer skips OTP ════════════════════════════ */

describe("signed-in checkout skips OTP", () => {
  it("places an order WITHOUT a fresh OTP when the caller vouches for the phone", async () => {
    // No sendOtp/verifyOtp here — simulating a returning customer whose 30-minute
    // OTP window has long closed but whose session still proves the phone.
    const placed = await placeOrder(
      ctx.db,
      {
        cart: [{ variantId, quantity: 1 }],
        name: "Returning Customer",
        phone: "01710000107",
        address: ADDRESS,
        paymentMethod: "cod",
      },
      { trustPhone: true },
    );
    expect(placed.orderNumber).toMatch(/^TC-\d{6}-\d{4}$/);
  });

  it("STILL refuses when neither an OTP nor trustPhone is present", async () => {
    await expect(
      placeOrder(ctx.db, {
        cart: [{ variantId, quantity: 1 }],
        name: "Unverified",
        phone: "01710000108",
        address: ADDRESS,
        paymentMethod: "cod",
      }),
    ).rejects.toThrow(/verify your phone/i);
  });
});
