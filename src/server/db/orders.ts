import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { adminUsers, customers } from "./schema";
import { productVariants } from "./catalog";

/**
 * Orders (Phase 2).
 *
 * ── Two state machines, not one ─────────────────────────────────────────────
 * A single `status` column silently assumes payment precedes fulfilment. With
 * cash on delivery, payment happens AFTER the parcel arrives. Conflating them
 * would be a design bug that only surfaced once money was moving.
 *
 *   fulfillment_status : where the garment is
 *   payment_status     : where the money is
 *
 * They advance independently, joined by `payment_timing`. This is also what lets
 * bKash and bank transfer arrive later as new payment methods rather than a
 * rewrite of the order pipeline.
 *
 * ── Snapshots, not joins ────────────────────────────────────────────────────
 * order_items copy the SKU, name, size, colour and unit price at the moment of
 * purchase. They never join to the live product. If a price changes tomorrow,
 * yesterday's order must not silently change with it — that is fraud, or at best
 * an unanswerable customer-service call.
 *
 * ── Money ───────────────────────────────────────────────────────────────────
 * Integer minor units (poisha) everywhere. Never a float.
 */

export const fulfillmentStatusEnum = pgEnum("fulfillment_status", [
  "awaiting_payment", // online prepayment in flight; stock held during redirect
  "pending_verification", // placed; awaiting the confirmation call
  "verified", // customer confirmed; stock reserved
  "processing",
  "packed",
  "shipped",
  "delivered",
  "completed",
  "cancelled", // by customer, or by us before dispatch
  "rejected", // verification failed / unreachable / suspected fraud
  "returned",
  "rto", // refused at the door — the defining COD risk
]);

export const paymentStatusEnum = pgEnum("payment_status", [
  "due", // COD: nothing collected yet
  "paid", // prepaid (bKash/bank) cleared
  "collected", // COD: courier took the cash
  "settled", // courier remitted it to us
  "refunded",
  "failed",
]);

export const paymentMethodEnum = pgEnum("payment_method", [
  "cod",
  "sslcommerz", // online prepayment aggregator: bKash/Nagad/Rocket/card/bank
  "bkash", // reserved for a possible future direct-bKash provider
  "bank_transfer",
]);

export const paymentTimingEnum = pgEnum("payment_timing", [
  "prepaid",
  "postpaid",
]);

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    /** Human-quotable on the phone: TC-260712-0001. Never the uuid. */
    orderNumber: text("order_number").notNull(),

    // Null for guest checkout — which is the norm in this market.
    customerId: uuid("customer_id").references(() => customers.id, {
      onDelete: "set null",
    }),

    // Contact details are SNAPSHOTTED. A customer editing their profile must not
    // rewrite the phone number a courier is already dialling.
    customerName: text("customer_name").notNull(),
    customerPhone: text("customer_phone").notNull(),
    customerEmail: text("customer_email"),

    fulfillmentStatus: fulfillmentStatusEnum("fulfillment_status")
      .notNull()
      .default("pending_verification"),
    paymentStatus: paymentStatusEnum("payment_status").notNull().default("due"),
    paymentMethod: paymentMethodEnum("payment_method").notNull().default("cod"),
    paymentTiming: paymentTimingEnum("payment_timing").notNull().default("postpaid"),

    // Money — integer poisha, all of it recomputed server-side.
    subtotalMinor: integer("subtotal_minor").notNull(),
    discountMinor: integer("discount_minor").notNull().default(0),
    shippingMinor: integer("shipping_minor").notNull().default(0),
    totalMinor: integer("total_minor").notNull(),
    /** Cash the courier must collect at the door. total − any advance paid. */
    codAmountMinor: integer("cod_amount_minor").notNull().default(0),
    advancePaidMinor: integer("advance_paid_minor").notNull().default(0),

    couponCode: text("coupon_code"),

    /** Snapshot. Address rows may be edited or deleted; an order may not. */
    shippingAddress: jsonb("shipping_address").notNull(),

    /** Anti-fraud: the phone must be OTP-verified before an order is accepted. */
    phoneVerified: integer("phone_verified").notNull().default(0),

    // Unguessable capability token for the confirmation page. Order NUMBERS are
    // sequential (TC-YYMMDD-NNNN) and therefore guessable, so the number alone
    // must never grant access to a stranger's name/phone/address. A guest views
    // their order via this token; a signed-in customer via ownership.
    accessToken: text("access_token"),

    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    verifiedBy: uuid("verified_by").references(() => adminUsers.id, {
      onDelete: "set null",
    }),

    placedAt: timestamp("placed_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),

    notes: text("notes"),
    ip: text("ip"),
  },
  (t) => [
    uniqueIndex("orders_number_key").on(t.orderNumber),
    // The approval queue. A partial index keeps it fast even when the table is
    // mostly historical orders.
    index("orders_pending_idx")
      .on(t.placedAt)
      .where(sql`${t.fulfillmentStatus} = 'pending_verification'`),
    index("orders_status_idx").on(t.fulfillmentStatus, t.placedAt),
    index("orders_customer_idx").on(t.customerId, t.placedAt),
    index("orders_phone_idx").on(t.customerPhone),
    check("orders_total_non_negative", sql`${t.totalMinor} >= 0`),
    check("orders_subtotal_non_negative", sql`${t.subtotalMinor} >= 0`),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),

    // `restrict`: a variant that has ever been ordered cannot be deleted. It can
    // be archived. History must remain answerable.
    variantId: uuid("variant_id")
      .notNull()
      .references(() => productVariants.id, { onDelete: "restrict" }),

    // Snapshots — deliberately duplicated from the catalogue.
    sku: text("sku").notNull(),
    productName: text("product_name").notNull(),
    productSlug: text("product_slug").notNull(),
    size: text("size").notNull(),
    colorName: text("color_name").notNull(),
    imageUrl: text("image_url"),

    /** The price AT PURCHASE, in poisha. Never re-derived from the catalogue. */
    unitPriceMinor: integer("unit_price_minor").notNull(),
    quantity: integer("quantity").notNull(),
    lineTotalMinor: integer("line_total_minor").notNull(),
  },
  (t) => [
    index("order_items_order_idx").on(t.orderId),
    index("order_items_variant_idx").on(t.variantId),
    check("order_items_quantity_positive", sql`${t.quantity} > 0`),
    check("order_items_price_non_negative", sql`${t.unitPriceMinor} >= 0`),
  ],
);

/** The order timeline. Append-only; every transition writes one row. */
export const orderEvents = pgTable(
  "order_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    actorType: text("actor_type").notNull(), // admin | customer | system
    actorId: uuid("actor_id"),
    fromStatus: text("from_status"),
    toStatus: text("to_status").notNull(),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("order_events_order_idx").on(t.orderId, t.createdAt)],
);

/**
 * Stock claimed by an order but not yet shipped.
 *
 * Reserved at placement, released on cancel/reject/expiry, converted to a real
 * decrement of on_hand when the parcel ships. `expires_at` exists because a COD
 * order that nobody can reach must eventually give its stock back — otherwise a
 * single unreachable customer holds the last coat hostage forever.
 */
export const inventoryReservations = pgTable(
  "inventory_reservations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => productVariants.id, { onDelete: "restrict" }),
    quantity: integer("quantity").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    releasedAt: timestamp("released_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("inventory_reservations_order_idx").on(t.orderId),
    index("inventory_reservations_expiry_idx")
      .on(t.expiresAt)
      .where(sql`${t.releasedAt} is null`),
    check("inventory_reservations_qty_positive", sql`${t.quantity} > 0`),
  ],
);

/**
 * Phone OTP.
 *
 * The code is stored HASHED, like any other credential — a database leak must
 * not hand an attacker a working one-time code. `attempts` is capped so the
 * six-digit space cannot simply be walked.
 */
export const phoneVerifications = pgTable(
  "phone_verifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    phone: text("phone").notNull(),
    codeHash: text("code_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    attempts: integer("attempts").notNull().default(0),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    ip: text("ip"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("phone_verifications_phone_idx").on(t.phone, t.createdAt),
    check("phone_verifications_attempts", sql`${t.attempts} >= 0`),
  ],
);

/** Money actually moved. One row per payment event, never mutated in place. */
export const payments = pgTable(
  "payments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    method: paymentMethodEnum("method").notNull(),
    amountMinor: integer("amount_minor").notNull(),
    status: paymentStatusEnum("status").notNull(),
    /** bKash trxID, bank slip number, courier remittance id. */
    reference: text("reference"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("payments_order_idx").on(t.orderId)],
);

/**
 * Every message we sent a customer about an order.
 *
 * Recorded even when delivery FAILS, and the exact body is stored. When a
 * customer says "nobody told me it shipped", support needs to answer from
 * evidence rather than assumption — and a failed send is precisely the case you
 * most need a record of.
 *
 * Also the guard against double-texting: one row per (order, event).
 */
export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    channel: text("channel").notNull().default("sms"),
    /** order_received | order_confirmed | order_shipped | order_cancelled */
    event: text("event").notNull(),
    recipient: text("recipient").notNull(),
    /** The message as actually sent. */
    body: text("body").notNull(),
    status: text("status").notNull(), // sent | failed
    providerRef: text("provider_ref"),
    error: text("error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("notifications_order_idx").on(t.orderId, t.createdAt),
    // One notification per event per order PER CHANNEL — a retried transition
    // cannot text or email the customer twice about the same thing, but SMS and
    // email are distinct channels and both legitimately fire for one event.
    uniqueIndex("notifications_order_event_key").on(t.orderId, t.event, t.channel),
  ],
);
