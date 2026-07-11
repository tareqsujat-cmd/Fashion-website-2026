import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { adminUsers } from "./schema";

/**
 * Catalogue and inventory (Phase 1).
 *
 * ── Money ───────────────────────────────────────────────────────────────────
 * Every amount is an INTEGER in minor units (poisha; 1 BDT = 100 poisha).
 * Never a float. `0.1 + 0.2 !== 0.3` is not a curiosity when it is someone's
 * money — it is a reconciliation failure. ৳10,700.00 is stored as 1_070_000.
 *
 * ── Variants ────────────────────────────────────────────────────────────────
 * The old model had `sizes: string[]` and `colors: []` as independent lists: an
 * implicit cartesian product with no identity. You cannot hold stock against
 * "Medium" and "Camel" separately, so you cannot prevent overselling, and an
 * order line cannot say precisely what was bought. `product_variants` gives
 * every sellable combination a row and a SKU. Everything downstream — orders,
 * inventory, reservations — points at a variant, never at a product.
 */

export const productStatusEnum = pgEnum("product_status", [
  "draft",
  "active",
  "archived",
]);

/* ── Taxonomy ───────────────────────────────────────────────────────────────*/

export const brands = pgTable(
  "brands",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
  },
  (t) => [uniqueIndex("brands_slug_key").on(t.slug)],
);

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    position: integer("position").notNull().default(0),
  },
  (t) => [uniqueIndex("categories_slug_key").on(t.slug)],
);

export const collections = pgTable(
  "collections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    description: text("description"),
  },
  (t) => [uniqueIndex("collections_slug_key").on(t.slug)],
);

/* ── Products ───────────────────────────────────────────────────────────────*/

export const products = pgTable(
  "products",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),

    brandId: uuid("brand_id").references(() => brands.id, {
      onDelete: "restrict",
    }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    collectionId: uuid("collection_id").references(() => collections.id, {
      onDelete: "set null",
    }),

    description: text("description").notNull().default(""),
    materials: text("materials"),
    care: text("care"),
    shipping: text("shipping"),

    // Products are ARCHIVED, never hard-deleted: order lines snapshot the name
    // and price, but reviews and analytics still reference product_id.
    status: productStatusEnum("status").notNull().default("draft"),
    featured: integer("featured").notNull().default(0),

    // Denormalised from reviews for listing pages. Recomputed, never authored.
    rating: real("rating").notNull().default(0),
    reviewCount: integer("review_count").notNull().default(0),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("products_slug_key").on(t.slug),
    index("products_status_featured_idx").on(t.status, t.featured),
    index("products_category_idx").on(t.categoryId),
  ],
);

export const productTags = pgTable(
  "product_tags",
  {
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    tag: text("tag").notNull(), // New | Bestseller | Trending | Limited | Sale
  },
  (t) => [
    primaryKey({ columns: [t.productId, t.tag] }),
    index("product_tags_tag_idx").on(t.tag),
  ],
);

export const productMedia = pgTable(
  "product_media",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    alt: text("alt"),
    position: integer("position").notNull().default(0),
  },
  (t) => [index("product_media_product_idx").on(t.productId, t.position)],
);

/* ── Variants — the sellable unit ───────────────────────────────────────────*/

export const productVariants = pgTable(
  "product_variants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),

    /** Human-readable, stable, unique. Printed on picking slips. */
    sku: text("sku").notNull(),

    size: text("size").notNull(),
    colorName: text("color_name").notNull(),
    colorHex: text("color_hex").notNull(),

    /** Minor units (poisha). Price lives on the VARIANT: a size XL may cost more. */
    priceMinor: integer("price_minor").notNull(),
    /** Was-price, for showing a discount. Null when not on sale. */
    compareAtMinor: integer("compare_at_minor"),

    /** Made-to-order variants are always purchasable and skip stock checks. */
    trackInventory: integer("track_inventory").notNull().default(1),

    status: productStatusEnum("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("product_variants_sku_key").on(t.sku),
    // One row per product+size+colour. Stops a duplicate variant silently
    // splitting the stock for one real-world garment across two rows.
    uniqueIndex("product_variants_combo_key").on(t.productId, t.size, t.colorName),
    index("product_variants_product_idx").on(t.productId),
    check("product_variants_price_positive", sql`${t.priceMinor} >= 0`),
  ],
);

/* ── Inventory ──────────────────────────────────────────────────────────────*/

/**
 * Stock, per variant.
 *
 *   available = on_hand - reserved
 *
 * `reserved` is claimed at order placement and released on cancel, rejection or
 * expiry; `on_hand` only falls when the parcel actually ships. The CHECK
 * constraint means the DATABASE refuses to over-reserve — an application bug
 * cannot oversell a garment, because the write is rejected outright. That
 * guarantee cannot live in application code, which races with itself.
 */
export const inventory = pgTable(
  "inventory",
  {
    variantId: uuid("variant_id")
      .primaryKey()
      .references(() => productVariants.id, { onDelete: "cascade" }),
    onHand: integer("on_hand").notNull().default(0),
    reserved: integer("reserved").notNull().default(0),
    /** Low-stock alert threshold. */
    safetyStock: integer("safety_stock").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("inventory_on_hand_positive", sql`${t.onHand} >= 0`),
    check("inventory_reserved_positive", sql`${t.reserved} >= 0`),
    // The whole point.
    check("inventory_no_oversell", sql`${t.reserved} <= ${t.onHand}`),
  ],
);

/**
 * Every stock movement, append-only. Restock history is an audit trail, not a
 * mutable number — "why do we have 3 of these?" must always be answerable.
 */
export const inventoryAdjustments = pgTable(
  "inventory_adjustments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => productVariants.id, { onDelete: "cascade" }),
    /** Signed: +50 restock, -1 damaged. */
    delta: integer("delta").notNull(),
    reason: text("reason").notNull(), // restock | damage | shrinkage | correction | rto
    note: text("note"),
    actorId: uuid("actor_id").references(() => adminUsers.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("inventory_adjustments_variant_idx").on(t.variantId, t.createdAt)],
);
