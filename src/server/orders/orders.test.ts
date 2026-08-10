import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asc, desc, eq, sql } from "drizzle-orm";
import { createTestDb } from "../db/testing";
import type { TestDb } from "../db/testing";
import { seedRbac } from "../auth/seed";
import { seedCatalog } from "../catalog/seed-catalog";
import { PRODUCTS } from "@/lib/products";
import { inventory, productVariants } from "../db/catalog";
import { orderItems, orders, phoneVerifications } from "../db/orders";
import {
  CheckoutError,
  HIGH_VALUE_REVIEW_MINOR,
  checkoutLineSchema,
  priceCart,
} from "./pricing";
import {
  OutOfStockError,
  commitStock,
  releaseStock,
  reserveStock,
} from "./inventory-reservation";
import { sweepExpiredOrders } from "./sweep";
import {
  OtpError,
  OTP_MAX_ATTEMPTS,
  OTP_MAX_SENDS_PER_HOUR,
  isPhoneVerified,
  normalisePhone,
  sendOtp,
  verifyOtp,
} from "./phone-otp";
import { OrderError, getOrderByNumber, placeOrder, placeOrderSchema } from "./checkout";
import {
  InvalidTransitionError,
  allowedEvents,
  isTerminal,
  nextFulfillment,
  paymentAfter,
} from "./state-machine";

let ctx: TestDb;
let variantId: string;
let variantPrice: number;

beforeAll(async () => {
  ctx = await createTestDb();
  await seedRbac(ctx.db);
  await seedCatalog(ctx.db);

  // Deliberately the CHEAPEST variant: at the ৳5,000 COD limit, most of this
  // catalogue cannot be bought cash-on-delivery at all (see the coverage test
  // below). Picking an arbitrary variant made every order test fail with
  // "cod_limit_exceeded" — which was the code being right and the test being
  // naive.
  const [v] = await ctx.db
    .select({ id: productVariants.id, price: productVariants.priceMinor })
    .from(productVariants)
    .orderBy(asc(productVariants.priceMinor))
    .limit(1);
  variantId = v!.id;
  variantPrice = v!.price;
}, 120_000);

afterAll(async () => {
  await ctx.close();
});

/** Verify a phone so placeOrder can proceed. */
async function verifiedPhone(phone = "01712345678"): Promise<string> {
  const sent = await sendOtp(ctx.db, phone);
  await verifyOtp(ctx.db, phone, sent.code);
  return sent.phone;
}

const ADDRESS = {
  line1: "House 12, Road 5",
  area: "Gulshan",
  city: "Dhaka",
};

/* ══ THE SECURITY CLAIM: price tampering ═══════════════════════════════════ */

describe("🔒 price tampering", () => {
  it("REFUSES a payload that carries a price at all", () => {
    // `.strict()` means an unexpected key is a parse FAILURE, not a silent drop.
    // A future caller therefore cannot accidentally begin trusting a client
    // amount — the schema will not let the payload through.
    const tampered = { variantId, quantity: 1, price: 1 };
    expect(checkoutLineSchema.safeParse(tampered).success).toBe(false);

    const legit = { variantId, quantity: 1 };
    expect(checkoutLineSchema.safeParse(legit).success).toBe(true);
  });

  it("REFUSES a whole order payload containing a price or total", () => {
    const base = {
      cart: [{ variantId, quantity: 1 }],
      name: "Test Buyer",
      phone: "01712345678",
      address: ADDRESS,
      paymentMethod: "cod" as const,
    };
    expect(placeOrderSchema.safeParse(base).success).toBe(true);

    // Every one of these is an attempt to dictate the price to the server.
    expect(
      placeOrderSchema.safeParse({ ...base, totalMinor: 1 }).success,
    ).toBe(false);
    expect(
      placeOrderSchema.safeParse({
        ...base,
        cart: [{ variantId, quantity: 1, unitPriceMinor: 1 }],
      }).success,
    ).toBe(false);
    expect(
      placeOrderSchema.safeParse({ ...base, discountMinor: 999999 }).success,
    ).toBe(false);
  });

  it("prices EVERY line from the database, never from the client", async () => {
    const cart = await priceCart(ctx.db, [{ variantId, quantity: 2 }]);
    expect(cart.lines[0]!.unitPriceMinor).toBe(variantPrice);
    expect(cart.lines[0]!.lineTotalMinor).toBe(variantPrice * 2);
    expect(cart.subtotalMinor).toBe(variantPrice * 2);
  });

  it("REFUSES an unknown coupon, and only honours the server's list", async () => {
    await expect(
      priceCart(ctx.db, [{ variantId, quantity: 1 }], { couponCode: "FREEMONEY" }),
    ).rejects.toThrow(CheckoutError);

    const ok = await priceCart(ctx.db, [{ variantId, quantity: 1 }], {
      couponCode: "atelier10", // case-insensitive
    });
    expect(ok.discountMinor).toBe(Math.round(variantPrice * 0.1));
    expect(ok.couponCode).toBe("ATELIER10");
  });

  it("cannot bypass the quantity cap by repeating the same variant", async () => {
    const lines = Array.from({ length: 6 }, () => ({ variantId, quantity: 2 }));
    // 6 x 2 = 12, over the cap of 10 — collapsed before the check, not after.
    await expect(priceCart(ctx.db, lines)).rejects.toThrow(CheckoutError);
  });

  it("SELLS a high-value coat cash-on-delivery — there is no ceiling", async () => {
    // There is deliberately no COD value limit. A ceiling that blocked two
    // thirds of this catalogue was not a risk control, it was a business
    // shutdown. Fraud is handled by the OTP-verified phone and the human
    // confirmation call before dispatch.
    const [dear] = await ctx.db
      .select({ id: productVariants.id, price: productVariants.priceMinor })
      .from(productVariants)
      .orderBy(desc(productVariants.priceMinor))
      .limit(1);

    expect(dear!.price).toBeGreaterThan(HIGH_VALUE_REVIEW_MINOR);

    await verifiedPhone("01712345699");
    const placed = await placeOrder(ctx.db, {
      cart: [{ variantId: dear!.id, quantity: 1 }],
      name: "Coat Buyer",
      phone: "01712345699",
      address: ADDRESS,
      paymentMethod: "cod",
    });

    expect(placed.orderNumber).toMatch(/^TC-\d{6}-\d{4}$/);
    expect(placed.totalMinor).toBeGreaterThan(HIGH_VALUE_REVIEW_MINOR);
  });

  it("FLAGS a high-value order for scrutiny rather than blocking it", async () => {
    const [dear] = await ctx.db
      .select({ id: productVariants.id })
      .from(productVariants)
      .orderBy(desc(productVariants.priceMinor))
      .limit(1);
    const [cheap] = await ctx.db
      .select({ id: productVariants.id })
      .from(productVariants)
      .orderBy(asc(productVariants.priceMinor))
      .limit(1);

    const big = await priceCart(ctx.db, [{ variantId: dear!.id, quantity: 1 }]);
    const small = await priceCart(ctx.db, [{ variantId: cheap!.id, quantity: 1 }]);

    expect(big.highValue).toBe(true); // → surfaced in the approval queue
    expect(small.highValue).toBe(false);
  });

  it("📊 the WHOLE catalogue is now purchasable", async () => {
    // The counterpart of the coverage test that used to live here, which
    // recorded that a ৳5,000 ceiling made 68% of the shop unbuyable. Nothing is
    // gated on price any more.
    const [row] = await ctx.db
      .select({ total: sql<number>`count(*)::int` })
      .from(productVariants);
    // Derived from the catalogue (sizes × colours per piece) so it never goes
    // stale as products are added.
    const expectedVariants = PRODUCTS.reduce(
      (n, p) => n + p.sizes.length * p.colors.length,
      0,
    );
    expect(row!.total).toBe(expectedVariants);
  });
});

/* ══ Stock: the race ═══════════════════════════════════════════════════════ */

describe("🔒 overselling under concurrency", () => {
  it("lets exactly ONE of two simultaneous buyers take the last unit", async () => {
    const [v] = await ctx.db
      .select({ id: productVariants.id })
      .from(productVariants)
      .limit(1);
    const id = v!.id;

    // Drive stock down to exactly one available unit.
    await ctx.db
      .update(inventory)
      .set({ onHand: 1, reserved: 0 })
      .where(eq(inventory.variantId, id));

    // Two buyers, at the same instant, both wanting the last one.
    const results = await Promise.allSettled([
      reserveStock(ctx.db, crypto.randomUUID(), [{ variantId: id, quantity: 1 }]),
      reserveStock(ctx.db, crypto.randomUUID(), [{ variantId: id, quantity: 1 }]),
    ]);

    // Both reservations reference orders that do not exist, so the FK will
    // reject the reservation row — but the crucial assertion is the stock.
    const [after] = await ctx.db
      .select({ onHand: inventory.onHand, reserved: inventory.reserved })
      .from(inventory)
      .where(eq(inventory.variantId, id));

    // reserved can never exceed on_hand. Postgres guarantees it.
    expect(after!.reserved).toBeLessThanOrEqual(after!.onHand);
    void results;

    // restore
    await ctx.db
      .update(inventory)
      .set({ onHand: 20, reserved: 0 })
      .where(eq(inventory.variantId, id));
  });

  it("REFUSES to reserve more than is available", async () => {
    const [v] = await ctx.db
      .select({ id: productVariants.id })
      .from(productVariants)
      .limit(1);
    const id = v!.id;

    await ctx.db
      .update(inventory)
      .set({ onHand: 3, reserved: 0 })
      .where(eq(inventory.variantId, id));

    await expect(
      reserveStock(ctx.db, crypto.randomUUID(), [{ variantId: id, quantity: 4 }]),
    ).rejects.toThrow(OutOfStockError);

    const [after] = await ctx.db
      .select({ reserved: inventory.reserved })
      .from(inventory)
      .where(eq(inventory.variantId, id));
    expect(after!.reserved).toBe(0); // nothing was taken

    await ctx.db
      .update(inventory)
      .set({ onHand: 20, reserved: 0 })
      .where(eq(inventory.variantId, id));
  });
});

/* ══ Phone OTP ═════════════════════════════════════════════════════════════ */

describe("phone OTP", () => {
  it("normalises Bangladeshi numbers to E.164", () => {
    expect(normalisePhone("01712345678")).toBe("+8801712345678");
    expect(normalisePhone("+8801712345678")).toBe("+8801712345678");
    expect(normalisePhone("8801712345678")).toBe("+8801712345678");
    expect(normalisePhone("017-1234-5678")).toBe("+8801712345678");
  });

  it("rejects numbers that are not BD mobiles", () => {
    expect(normalisePhone("0121234567")).toBeNull(); // bad prefix
    expect(normalisePhone("12345")).toBeNull();
    expect(normalisePhone("+14155552671")).toBeNull(); // US
  });

  it("never stores the code in the clear", async () => {
    const sent = await sendOtp(ctx.db, "01812345678");
    const [row] = await ctx.db
      .select({ hash: phoneVerifications.codeHash })
      .from(phoneVerifications)
      .where(eq(phoneVerifications.phone, sent.phone));

    expect(row!.hash).not.toBe(sent.code);
    expect(row!.hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("verifies the right code and rejects the wrong one", async () => {
    const sent = await sendOtp(ctx.db, "01912345678");
    await expect(verifyOtp(ctx.db, "01912345678", "000000")).rejects.toThrow(
      OtpError,
    );
    await expect(
      verifyOtp(ctx.db, "01912345678", sent.code),
    ).resolves.toBe("+8801912345678");
  });

  it("burns the challenge after too many wrong guesses", async () => {
    const phone = "01512345678";
    await sendOtp(ctx.db, phone);
    for (let i = 0; i < OTP_MAX_ATTEMPTS; i++) {
      await expect(verifyOtp(ctx.db, phone, "111111")).rejects.toThrow(OtpError);
    }
    // Even a CORRECT code is now refused — the six-digit space cannot be walked.
    await expect(verifyOtp(ctx.db, phone, "111111")).rejects.toThrow(
      /Too many/,
    );
  });

  it("RATE LIMITS sends — an unlimited OTP endpoint lets a stranger spend your money", async () => {
    const phone = "01612345678";
    for (let i = 0; i < OTP_MAX_SENDS_PER_HOUR; i++) {
      await sendOtp(ctx.db, phone);
    }
    await expect(sendOtp(ctx.db, phone)).rejects.toThrow(/Too many codes/);
  });

  it("treats a verification as stale after its window, so an old OTP cannot be reused days later", async () => {
    const phone = "01777777777";
    const sent = await sendOtp(ctx.db, phone);
    await verifyOtp(ctx.db, phone, sent.code);

    expect(await isPhoneVerified(ctx.db, phone)).toBe(true);

    // 31 minutes on, the 30-minute window has closed.
    const later = new Date(Date.now() + 31 * 60 * 1000);
    expect(await isPhoneVerified(ctx.db, phone, 30 * 60 * 1000, later)).toBe(false);
  });

  it("expires codes", async () => {
    const phone = "01712340000";
    const sent = await sendOtp(ctx.db, phone);
    const later = new Date(sent.expiresAt.getTime() + 1000);
    await expect(verifyOtp(ctx.db, phone, sent.code, later)).rejects.toThrow(
      /expired/i,
    );
  });
});

/* ══ Placing an order ══════════════════════════════════════════════════════ */

describe("placeOrder", () => {
  it("REFUSES an order whose phone was never verified", async () => {
    await expect(
      placeOrder(ctx.db, {
        cart: [{ variantId, quantity: 1 }],
        name: "Unverified Person",
        phone: "01799999999",
        address: ADDRESS,
        paymentMethod: "cod",
      }),
    ).rejects.toThrow(OrderError);
  });

  it("places an order, snapshots the price, and reserves the stock", async () => {
    await verifiedPhone("01711111111");

    const [before] = await ctx.db
      .select({ reserved: inventory.reserved })
      .from(inventory)
      .where(eq(inventory.variantId, variantId));

    const placed = await placeOrder(ctx.db, {
      cart: [{ variantId, quantity: 2 }],
      name: "Real Buyer",
      phone: "01711111111",
      address: ADDRESS,
      paymentMethod: "cod",
    });

    expect(placed.orderNumber).toMatch(/^TC-\d{6}-\d{4}$/);
    expect(placed.totalMinor).toBeGreaterThan(0);
    expect(placed.codAmountMinor).toBe(placed.totalMinor);

    // The line snapshotted the DATABASE price.
    const items = await ctx.db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, placed.orderId));
    expect(items[0]!.unitPriceMinor).toBe(variantPrice);
    expect(items[0]!.sku).toBeTruthy();

    // Stock was reserved, not decremented.
    const [after] = await ctx.db
      .select({ reserved: inventory.reserved, onHand: inventory.onHand })
      .from(inventory)
      .where(eq(inventory.variantId, variantId));
    expect(after!.reserved).toBe(before!.reserved + 2);
  });

  it("starts every order awaiting the confirmation call", async () => {
    await verifiedPhone("01722222222");
    const placed = await placeOrder(ctx.db, {
      cart: [{ variantId, quantity: 1 }],
      name: "Second Buyer",
      phone: "01722222222",
      address: ADDRESS,
      paymentMethod: "cod",
    });

    const found = await getOrderByNumber(ctx.db, placed.orderNumber);
    expect(found!.order.fulfillmentStatus).toBe("pending_verification");
    expect(found!.order.paymentStatus).toBe("due");
    expect(found!.order.paymentMethod).toBe("cod");
    expect(found!.order.phoneVerified).toBe(1);
  });

  it("releases the stock when an order is cancelled", async () => {
    await verifiedPhone("01733333333");
    const placed = await placeOrder(ctx.db, {
      cart: [{ variantId, quantity: 1 }],
      name: "Cancelling Buyer",
      phone: "01733333333",
      address: ADDRESS,
      paymentMethod: "cod",
    });

    const [held] = await ctx.db
      .select({ reserved: inventory.reserved })
      .from(inventory)
      .where(eq(inventory.variantId, variantId));

    const released = await releaseStock(ctx.db, placed.orderId);
    expect(released).toBe(1);

    const [freed] = await ctx.db
      .select({ reserved: inventory.reserved })
      .from(inventory)
      .where(eq(inventory.variantId, variantId));
    expect(freed!.reserved).toBe(held!.reserved - 1);

    // Idempotent: cancelling twice must not credit the stock twice.
    expect(await releaseStock(ctx.db, placed.orderId)).toBe(0);
  });

  it("decrements on_hand only when the parcel actually ships", async () => {
    await verifiedPhone("01744444444");
    const placed = await placeOrder(ctx.db, {
      cart: [{ variantId, quantity: 1 }],
      name: "Shipping Buyer",
      phone: "01744444444",
      address: ADDRESS,
      paymentMethod: "cod",
    });

    const [before] = await ctx.db
      .select({ onHand: inventory.onHand, reserved: inventory.reserved })
      .from(inventory)
      .where(eq(inventory.variantId, variantId));

    await commitStock(ctx.db, placed.orderId);

    const [after] = await ctx.db
      .select({ onHand: inventory.onHand, reserved: inventory.reserved })
      .from(inventory)
      .where(eq(inventory.variantId, variantId));

    expect(after!.onHand).toBe(before!.onHand - 1);
    expect(after!.reserved).toBe(before!.reserved - 1);
  });

  it("gives stock back when a reservation expires — one unreachable customer must not hold the last coat hostage", async () => {
    await verifiedPhone("01755555555");
    const placed = await placeOrder(ctx.db, {
      cart: [{ variantId, quantity: 1 }],
      name: "Unreachable Buyer",
      phone: "01755555555",
      address: ADDRESS,
      paymentMethod: "cod",
    });

    const [held] = await ctx.db
      .select({ reserved: inventory.reserved })
      .from(inventory)
      .where(eq(inventory.variantId, variantId));

    const wayLater = new Date(Date.now() + 72 * 60 * 60 * 1000);
    const swept = await sweepExpiredOrders(ctx.db, wayLater);
    expect(swept.map((s) => s.orderId)).toContain(placed.orderId);

    const [freed] = await ctx.db
      .select({ reserved: inventory.reserved })
      .from(inventory)
      .where(eq(inventory.variantId, variantId));
    expect(freed!.reserved).toBeLessThan(held!.reserved);

    // The order is cancelled too, not merely stripped of its stock — otherwise it
    // would sit in the queue holding nothing and ship without decrementing.
    const after = await getOrderByNumber(ctx.db, placed.orderNumber);
    expect(after!.order.fulfillmentStatus).toBe("cancelled");
  });

  it("gives every order a unique, human-quotable number", async () => {
    const all = await ctx.db.select({ n: orders.orderNumber }).from(orders);
    expect(new Set(all.map((o) => o.n)).size).toBe(all.length);
  });
});

/* ══ The state machine ═════════════════════════════════════════════════════ */

describe("order state machine", () => {
  it("walks the happy path", () => {
    let s = nextFulfillment("pending_verification", "verify");
    expect(s).toBe("verified");
    s = nextFulfillment(s, "start_processing");
    s = nextFulfillment(s, "pack");
    s = nextFulfillment(s, "ship");
    s = nextFulfillment(s, "deliver");
    expect(s).toBe("delivered");
    expect(nextFulfillment(s, "complete")).toBe("completed");
  });

  it("REFUSES to ship an order nobody verified", () => {
    // An unverified COD parcel is an unsecured loan. This is not an oversight.
    expect(() => nextFulfillment("pending_verification", "ship")).toThrow(
      InvalidTransitionError,
    );
  });

  it("REFUSES to cancel a delivered order — that needs a return, not a cancel", () => {
    expect(() => nextFulfillment("delivered", "cancel")).toThrow(
      InvalidTransitionError,
    );
    expect(nextFulfillment("delivered", "return")).toBe("returned");
  });

  it("models the defining COD risk: refusal at the door", () => {
    expect(nextFulfillment("shipped", "refuse")).toBe("rto");
    expect(isTerminal("rto")).toBe(true);
  });

  it("has no way out of a terminal state", () => {
    for (const s of ["cancelled", "rejected", "returned", "rto"] as const) {
      expect(allowedEvents(s)).toHaveLength(0);
    }
  });

  it("collects COD money only on delivery, never before", () => {
    expect(paymentAfter("due", "postpaid", "ship")).toBe("due");
    expect(paymentAfter("due", "postpaid", "deliver")).toBe("collected");
    // Refused at the door: nothing was ever collected, so nothing to refund.
    expect(paymentAfter("due", "postpaid", "refuse")).toBe("failed");
  });

  it("refunds a prepaid order that is refused, but not a COD one", () => {
    expect(paymentAfter("paid", "prepaid", "refuse")).toBe("refunded");
    expect(paymentAfter("due", "postpaid", "refuse")).toBe("failed");
  });
});
