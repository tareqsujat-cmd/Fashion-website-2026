import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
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
import { notifications, orders } from "../db/orders";
import { sendOtp, verifyOtp } from "../orders/phone-otp";
import { placeOrder, getOrderByNumber } from "../orders/checkout";
import { transitionOrder } from "../dal/orders";
import { consoleSmsProvider } from "../sms/console";
import { SmsError } from "../sms/provider";
import { consoleEmailProvider } from "../email/console";
import { EmailError } from "../email/provider";
import { notifyOrder } from "./order-notify";

/**
 * Order notifications.
 *
 * The behaviour that matters most is negative: a notification must never be able
 * to break an order. The parcel has shipped whether or not the SMS gateway was
 * having a bad afternoon.
 */

let ctx: TestDb;
let variantId: string;
const ADDRESS = { line1: "House 12, Road 5", area: "Gulshan", city: "Dhaka" };
const principals = new Map<string, AdminPrincipal>();
const as = (r: (typeof ROLE_KEYS)[keyof typeof ROLE_KEYS]) => principals.get(r)!;

async function codOrder(phone: string, email?: string) {
  const sent = await sendOtp(ctx.db, phone);
  await verifyOtp(ctx.db, phone, sent.code);
  return placeOrder(ctx.db, {
    cart: [{ variantId, quantity: 1 }],
    name: "Buyer",
    phone,
    ...(email ? { email } : {}),
    address: ADDRESS,
    paymentMethod: "cod",
  });
}

async function notesFor(orderId: string) {
  return ctx.db
    .select()
    .from(notifications)
    .where(eq(notifications.orderId, orderId));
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
      email: "notify@test.local",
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

/* ══ The customer actually hears from us ═══════════════════════════════════ */

describe("the customer is kept informed", () => {
  it("texts them when a COD order is placed, with the number and the total", async () => {
    const placed = await codOrder("01730000001");

    const rows = await notesFor(placed.orderId);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.event).toBe("order_received");
    expect(rows[0]!.status).toBe("sent");
    expect(rows[0]!.recipient).toBe("+8801730000001");
    expect(rows[0]!.body).toContain(placed.orderNumber);
    expect(rows[0]!.body).toMatch(/cash on delivery/i);
  });

  it("texts them on confirmation and again on dispatch — with the cash to have ready", async () => {
    const placed = await codOrder("01730000002");
    const admin = as(ROLE_KEYS.STORE_MANAGER);

    await transitionOrder(ctx.db, admin, placed.orderNumber, "verify");
    await transitionOrder(ctx.db, admin, placed.orderNumber, "start_processing");
    await transitionOrder(ctx.db, admin, placed.orderNumber, "pack");
    await transitionOrder(ctx.db, admin, placed.orderNumber, "ship");

    const rows = await notesFor(placed.orderId);
    const events = rows.map((r) => r.event).sort();
    expect(events).toEqual(["order_confirmed", "order_received", "order_shipped"]);

    // The single most useful thing a COD customer can be told.
    const shipped = rows.find((r) => r.event === "order_shipped")!;
    expect(shipped.body).toMatch(/keep .*৳/i);
    expect(shipped.body).toContain(placed.orderNumber);
  });

  it("says nothing about being 'packed' — nobody pays for that SMS", async () => {
    const placed = await codOrder("01730000003");
    const admin = as(ROLE_KEYS.STORE_MANAGER);
    await transitionOrder(ctx.db, admin, placed.orderNumber, "verify");
    await transitionOrder(ctx.db, admin, placed.orderNumber, "start_processing");
    await transitionOrder(ctx.db, admin, placed.orderNumber, "pack");

    const events = (await notesFor(placed.orderId)).map((r) => r.event);
    expect(events).not.toContain("order_packed");
    expect(events.sort()).toEqual(["order_confirmed", "order_received"]);
  });

  it("tells them when an order is cancelled", async () => {
    const placed = await codOrder("01730000004");
    await transitionOrder(
      ctx.db,
      as(ROLE_KEYS.STORE_MANAGER),
      placed.orderNumber,
      "cancel",
    );
    const rows = await notesFor(placed.orderId);
    expect(rows.map((r) => r.event)).toContain("order_cancelled");
  });
});

/* ══ Email rides alongside the SMS ═════════════════════════════════════════ */

describe("email is sent too — but only when the customer gave one", () => {
  it("sends BOTH an SMS and an email for an order placed with an address", async () => {
    const placed = await codOrder("01730000010", "buyer@example.com");

    const rows = await notesFor(placed.orderId);
    // One row per channel for the single order_received event.
    expect(rows).toHaveLength(2);
    const byChannel = Object.fromEntries(rows.map((r) => [r.channel, r]));
    expect(byChannel.sms!.event).toBe("order_received");
    expect(byChannel.email!.event).toBe("order_received");
    expect(byChannel.email!.recipient).toBe("buyer@example.com");
    expect(byChannel.email!.status).toBe("sent");
    // The email body is the readable receipt text, and names the order.
    expect(byChannel.email!.body).toContain(placed.orderNumber);
    expect(byChannel.email!.body).toMatch(/cash on delivery/i);
  });

  it("sends ONLY an SMS when no email was given", async () => {
    const placed = await codOrder("01730000011"); // no email
    const rows = await notesFor(placed.orderId);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.channel).toBe("sms");
  });

  it("does not email the same event twice (idempotent per channel)", async () => {
    const placed = await codOrder("01730000012", "again@example.com");
    // order_received already went out on both channels at placement.
    const second = await notifyOrder(ctx.db, placed.orderId, "order_received");
    expect(second).toBe(false);

    const emails = (await notesFor(placed.orderId)).filter(
      (r) => r.channel === "email" && r.event === "order_received",
    );
    expect(emails).toHaveLength(1); // one row, one email
  });

  it("still SMSes when email fails, and records the email failure", async () => {
    const spy = vi
      .spyOn(consoleEmailProvider, "send")
      .mockRejectedValue(new EmailError("unavailable", "resend down"));

    // Placement must not throw even though email is broken.
    const placed = await codOrder("01730000013", "fails@example.com");
    spy.mockRestore();

    const rows = await notesFor(placed.orderId);
    const sms = rows.find((r) => r.channel === "sms")!;
    const email = rows.find((r) => r.channel === "email")!;
    expect(sms.status).toBe("sent"); // the SMS was unaffected
    expect(email.status).toBe("failed");
    expect(email.error).toContain("resend down");
  });
});

/* ══ 🔒 It must never break an order ═══════════════════════════════════════ */

describe("🔒 a failed SMS must not break the order", () => {
  it("still SHIPS the order when the gateway refuses the message", async () => {
    const placed = await codOrder("01730000005");
    const admin = as(ROLE_KEYS.STORE_MANAGER);
    await transitionOrder(ctx.db, admin, placed.orderNumber, "verify");
    await transitionOrder(ctx.db, admin, placed.orderNumber, "start_processing");
    await transitionOrder(ctx.db, admin, placed.orderNumber, "pack");

    // The SMS gateway is down at the exact moment we dispatch the parcel.
    const spy = vi
      .spyOn(consoleSmsProvider, "send")
      .mockRejectedValue(new SmsError("unavailable", "gateway down"));

    // This must NOT throw. The parcel is going out regardless.
    await expect(
      transitionOrder(ctx.db, admin, placed.orderNumber, "ship"),
    ).resolves.toBe("shipped");

    spy.mockRestore();

    // The order really did move.
    const after = await getOrderByNumber(ctx.db, placed.orderNumber);
    expect(after!.order.fulfillmentStatus).toBe("shipped");

    // …and the failure is on the record, so support can see it and resend.
    const failed = (await notesFor(placed.orderId)).find(
      (r) => r.event === "order_shipped",
    )!;
    expect(failed.status).toBe("failed");
    expect(failed.error).toContain("gateway down");
    expect(failed.body).toContain(placed.orderNumber); // we know what we meant to say
  });

  it("notifyOrder itself never throws, even for an order that does not exist", async () => {
    await expect(
      notifyOrder(ctx.db, "00000000-0000-0000-0000-000000000000", "order_received"),
    ).resolves.toBe(false);
  });
});

/* ══ No double-texting ═════════════════════════════════════════════════════ */

describe("🔒 the same news is never sent twice", () => {
  it("does not text again if the same event is notified a second time", async () => {
    const placed = await codOrder("01730000006");

    // Placement already sent order_received. Try to send it again.
    const second = await notifyOrder(ctx.db, placed.orderId, "order_received");
    expect(second).toBe(false);

    const received = (await notesFor(placed.orderId)).filter(
      (r) => r.event === "order_received",
    );
    expect(received).toHaveLength(1); // one row, one SMS, one charge
  });
});

/* ══ Prepaid wording differs ═══════════════════════════════════════════════ */

describe("prepaid orders read differently", () => {
  it("says 'payment received' and does not ask for cash at the door", async () => {
    const placed = await codOrder("01730000007");

    // Make it look like a settled online order, then notify.
    await ctx.db
      .update(orders)
      .set({
        paymentTiming: "prepaid",
        paymentStatus: "paid",
        codAmountMinor: 0,
      })
      .where(eq(orders.id, placed.orderId));

    await notifyOrder(ctx.db, placed.orderId, "order_shipped");
    const shipped = (await notesFor(placed.orderId)).find(
      (r) => r.event === "order_shipped",
    )!;
    expect(shipped.body).toMatch(/nothing to pay/i);
    expect(shipped.body).not.toMatch(/keep ৳/i);
  });
});
