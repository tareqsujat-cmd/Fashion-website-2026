import { eq, inArray } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../auth/seed";
import {
  inventory,
  productVariants,
  productMedia,
  products,
} from "../db/catalog";

/**
 * Server-side repricing. THE security boundary of checkout.
 *
 * ── The invariant ───────────────────────────────────────────────────────────
 *   The client sends (variantId, quantity). Nothing else.
 *   The server resolves every price from the database.
 *
 * The cart lives in localStorage and carries a `price` field. That field is
 * attacker-controlled: anyone can open devtools and set it to 1. If the server
 * ever trusted it, a ৳15,500 suit could be bought for ৳1. So the checkout schema
 * below does not merely ignore a submitted price — it REFUSES to parse a payload
 * that contains one, so the mistake cannot be made silently by a future caller.
 *
 * This is also the proper fix for the coupon hole: a promo code is validated
 * here, against a server-side list, not in the browser.
 */

/** Free delivery above this, matching the storefront's promise. In poisha. */
export const FREE_DELIVERY_THRESHOLD_MINOR = 5_000 * 100; // ৳5,000
export const DELIVERY_FEE_MINOR = 80 * 100; // ৳80 — typical Dhaka courier rate
export const MAX_QUANTITY_PER_LINE = 10;
export const MAX_LINES_PER_ORDER = 20;

/**
 * High-value threshold — a FLAG, not a block.
 *
 * There is deliberately no cap on what may be bought cash-on-delivery: this is a
 * normal shop, and a ceiling that blocks two thirds of the catalogue is not a
 * risk control, it is a business shutdown.
 *
 * Fraud is handled where it belongs — by the OTP-verified phone number and by
 * the human confirmation call before dispatch. This constant simply marks an
 * order as worth extra scrutiny in the approval queue, so a ৳15,500 order from a
 * first-time buyer is looked at properly rather than waved through.
 *
 * If real RTO data later shows high-value COD is bleeding money, reintroduce a
 * limit THEN, with evidence — not on the strength of an industry average that
 * says nothing about this business.
 */
export const HIGH_VALUE_REVIEW_MINOR = 10_000 * 100; // ৳10,000

/** Recognised promo codes → rate. Server-side, so the client cannot invent one. */
const PROMO_CODES: Record<string, number> = {
  ATELIER10: 0.1,
};

/**
 * The ONLY shape checkout accepts.
 *
 * `.strict()` is load-bearing: it makes an unexpected key — say, `price` — a
 * parse *failure* rather than something silently dropped. A future engineer
 * cannot accidentally start trusting a client-supplied amount.
 */
export const checkoutLineSchema = z
  .object({
    variantId: z.uuid(),
    quantity: z.int().min(1).max(MAX_QUANTITY_PER_LINE),
  })
  .strict();

export const checkoutCartSchema = z
  .array(checkoutLineSchema)
  .min(1)
  .max(MAX_LINES_PER_ORDER);

export type CheckoutLine = z.infer<typeof checkoutLineSchema>;

export interface PricedLine {
  variantId: string;
  sku: string;
  productName: string;
  productSlug: string;
  size: string;
  colorName: string;
  imageUrl: string | null;
  /** Resolved from the database. Never from the client. */
  unitPriceMinor: number;
  quantity: number;
  lineTotalMinor: number;
  available: number;
}

export interface PricedCart {
  lines: PricedLine[];
  subtotalMinor: number;
  discountMinor: number;
  shippingMinor: number;
  totalMinor: number;
  couponCode: string | null;
  /** Worth a closer look on the confirmation call. Does NOT block the order. */
  highValue: boolean;
}

export class CheckoutError extends Error {
  readonly code:
    | "empty_cart"
    | "unknown_variant"
    | "inactive_variant"
    | "insufficient_stock"
    | "invalid_coupon";
  readonly detail?: string;

  constructor(
    code: CheckoutError["code"],
    message: string,
    detail?: string,
  ) {
    super(message);
    this.name = "CheckoutError";
    this.code = code;
    if (detail !== undefined) this.detail = detail;
  }
}

/**
 * Resolve a client cart into a priced, stock-checked cart.
 *
 * Every amount returned here comes from Postgres. Nothing the browser sent
 * influences a price.
 */
export async function priceCart(
  db: Db,
  lines: CheckoutLine[],
  opts: { couponCode?: string | undefined } = {},
): Promise<PricedCart> {
  if (lines.length === 0) {
    throw new CheckoutError("empty_cart", "Your bag is empty.");
  }

  // Collapse duplicate lines for the same variant, so quantity caps cannot be
  // bypassed by sending the same variant ten times.
  const wanted = new Map<string, number>();
  for (const line of lines) {
    wanted.set(
      line.variantId,
      (wanted.get(line.variantId) ?? 0) + line.quantity,
    );
  }
  for (const [variantId, qty] of wanted) {
    if (qty > MAX_QUANTITY_PER_LINE) {
      throw new CheckoutError(
        "insufficient_stock",
        `You can order at most ${MAX_QUANTITY_PER_LINE} of any one item.`,
        variantId,
      );
    }
  }

  const ids = [...wanted.keys()];

  const rows = await db
    .select({
      variantId: productVariants.id,
      sku: productVariants.sku,
      size: productVariants.size,
      colorName: productVariants.colorName,
      priceMinor: productVariants.priceMinor,
      variantStatus: productVariants.status,
      productName: products.name,
      productSlug: products.slug,
      productStatus: products.status,
      onHand: inventory.onHand,
      reserved: inventory.reserved,
    })
    .from(productVariants)
    .innerJoin(products, eq(products.id, productVariants.productId))
    .leftJoin(inventory, eq(inventory.variantId, productVariants.id))
    .where(inArray(productVariants.id, ids));

  const byId = new Map(rows.map((r) => [r.variantId, r]));

  // Primary image per product, for the order snapshot.
  const media = await db
    .select({ productId: productMedia.productId, url: productMedia.url })
    .from(productMedia);
  const imageByProduct = new Map<string, string>();
  for (const m of media) {
    if (!imageByProduct.has(m.productId)) imageByProduct.set(m.productId, m.url);
  }
  const productIdByVariant = await db
    .select({ id: productVariants.id, productId: productVariants.productId })
    .from(productVariants)
    .where(inArray(productVariants.id, ids));
  const pidBy = new Map(productIdByVariant.map((r) => [r.id, r.productId]));

  const priced: PricedLine[] = [];

  for (const [variantId, quantity] of wanted) {
    const row = byId.get(variantId);

    if (!row) {
      throw new CheckoutError(
        "unknown_variant",
        "One of the items in your bag no longer exists.",
        variantId,
      );
    }
    if (row.variantStatus !== "active" || row.productStatus !== "active") {
      throw new CheckoutError(
        "inactive_variant",
        `${row.productName} is no longer available.`,
        variantId,
      );
    }

    const available = (row.onHand ?? 0) - (row.reserved ?? 0);
    if (available < quantity) {
      throw new CheckoutError(
        "insufficient_stock",
        available <= 0
          ? `${row.productName} (${row.size}, ${row.colorName}) is out of stock.`
          : `Only ${available} left of ${row.productName} (${row.size}, ${row.colorName}).`,
        variantId,
      );
    }

    const productId = pidBy.get(variantId);
    priced.push({
      variantId,
      sku: row.sku,
      productName: row.productName,
      productSlug: row.productSlug,
      size: row.size,
      colorName: row.colorName,
      imageUrl: productId ? (imageByProduct.get(productId) ?? null) : null,
      unitPriceMinor: row.priceMinor, // ← from the database, always
      quantity,
      lineTotalMinor: row.priceMinor * quantity,
      available,
    });
  }

  const subtotalMinor = priced.reduce((n, l) => n + l.lineTotalMinor, 0);

  // Coupon, validated server-side.
  let discountMinor = 0;
  let couponCode: string | null = null;
  const raw = opts.couponCode?.trim().toUpperCase();
  if (raw) {
    const rate = PROMO_CODES[raw];
    if (rate === undefined) {
      throw new CheckoutError("invalid_coupon", "That code isn’t recognised.");
    }
    couponCode = raw;
    discountMinor = Math.round(subtotalMinor * rate);
  }

  const afterDiscount = subtotalMinor - discountMinor;
  const shippingMinor =
    afterDiscount >= FREE_DELIVERY_THRESHOLD_MINOR ? 0 : DELIVERY_FEE_MINOR;

  const totalMinor = afterDiscount + shippingMinor;

  return {
    lines: priced,
    subtotalMinor,
    discountMinor,
    shippingMinor,
    totalMinor,
    couponCode,
    highValue: totalMinor >= HIGH_VALUE_REVIEW_MINOR,
  };
}
