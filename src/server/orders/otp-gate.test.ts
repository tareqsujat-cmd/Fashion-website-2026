import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { asc, eq } from "drizzle-orm";
import { createTestDb } from "../db/testing";
import type { TestDb } from "../db/testing";
import { seedCatalog } from "../catalog/seed-catalog";
import { productVariants } from "../db/catalog";
import { orderEvents } from "../db/orders";
import { placeOrder, OrderError } from "./checkout";
import { sendOtp, verifyOtp } from "./phone-otp";
import { UNVERIFIED_PHONE_NOTE } from "@/lib/checkout-config";

/**
 * The phone-verification gate, and the switch that suspends it.
 *
 * The switch exists so a shop with no live SMS gateway can still trade. The
 * danger is obvious — it is one environment variable between "every order is
 * phone-proven" and "none are" — so these tests pin the direction it fails in:
 * anything other than an explicit "0" leaves the gate shut.
 */

let ctx: TestDb;
let variantId: string;
const ADDRESS = { line1: "House 12, Road 5", area: "Gulshan", city: "Dhaka" };

const order = (phone: string) =>
  placeOrder(ctx.db, {
    cart: [{ variantId, quantity: 1 }],
    name: "Buyer",
    phone,
    address: ADDRESS,
    paymentMethod: "cod" as const,
  });

beforeAll(async () => {
  ctx = await createTestDb();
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

afterEach(() => {
  delete process.env["NEXT_PUBLIC_CHECKOUT_REQUIRE_OTP"];
});

describe("🔒 the gate is shut unless it is explicitly opened", () => {
  it("REFUSES an unverified phone by default", async () => {
    await expect(order("01711111111")).rejects.toBeInstanceOf(OrderError);
  });

  it("REFUSES when the variable is anything other than 0", async () => {
    // A typo, a "false", a "no" — none of these may open the gate.
    for (const value of ["1", "true", "false", "no", "", "00", " 0"]) {
      process.env["NEXT_PUBLIC_CHECKOUT_REQUIRE_OTP"] = value;
      await expect(order("01722222222")).rejects.toBeInstanceOf(OrderError);
    }
  });

  it("still accepts a properly verified phone while the gate is on", async () => {
    const sent = await sendOtp(ctx.db, "01733333333");
    await verifyOtp(ctx.db, "01733333333", sent.code);
    const placed = await order("01733333333");
    expect(placed.orderNumber).toMatch(/^TC-/);
  });
});

describe("with verification suspended", () => {
  it("accepts an unverified phone", async () => {
    process.env["NEXT_PUBLIC_CHECKOUT_REQUIRE_OTP"] = "0";
    const placed = await order("01744444444");
    expect(placed.orderNumber).toMatch(/^TC-/);
  });

  it("marks the order so nobody dispatches on an unproven number", async () => {
    process.env["NEXT_PUBLIC_CHECKOUT_REQUIRE_OTP"] = "0";
    const placed = await order("01755555555");

    const [event] = await ctx.db
      .select({ note: orderEvents.note })
      .from(orderEvents)
      .where(eq(orderEvents.orderId, placed.orderId));

    expect(event!.note).toContain(UNVERIFIED_PHONE_NOTE);
  });

  it("does NOT mark an order whose phone really was verified", async () => {
    process.env["NEXT_PUBLIC_CHECKOUT_REQUIRE_OTP"] = "0";
    const sent = await sendOtp(ctx.db, "01766666666");
    await verifyOtp(ctx.db, "01766666666", sent.code);
    const placed = await order("01766666666");

    const [event] = await ctx.db
      .select({ note: orderEvents.note })
      .from(orderEvents)
      .where(eq(orderEvents.orderId, placed.orderId));

    expect(event!.note).not.toContain(UNVERIFIED_PHONE_NOTE);
  });

  it("still lands in pending_verification — the call is what protects us", async () => {
    process.env["NEXT_PUBLIC_CHECKOUT_REQUIRE_OTP"] = "0";
    const placed = await order("01777777777");
    const [event] = await ctx.db
      .select({ to: orderEvents.toStatus })
      .from(orderEvents)
      .where(eq(orderEvents.orderId, placed.orderId));
    expect(event!.to).toBe("pending_verification");
  });

  it("still rejects a number that is not a valid mobile", async () => {
    process.env["NEXT_PUBLIC_CHECKOUT_REQUIRE_OTP"] = "0";
    // Suspending OTP must not suspend validation.
    await expect(
      placeOrder(ctx.db, {
        cart: [{ variantId, quantity: 1 }],
        name: "Buyer",
        phone: "123",
        address: ADDRESS,
        paymentMethod: "cod",
      }),
    ).rejects.toBeInstanceOf(OrderError);
  });
});
