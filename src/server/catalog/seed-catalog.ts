import { eq } from "drizzle-orm";
import type { Db } from "../auth/seed";
import {
  brands,
  categories,
  collections,
  inventory,
  productMedia,
  productTags,
  productVariants,
  products,
} from "../db/catalog";
import { PRODUCTS } from "@/lib/products";
import { slugify } from "@/lib/utils";

/**
 * Migrate the hardcoded catalogue into Postgres.
 *
 * ── Pricing ─────────────────────────────────────────────────────────────────
 * The source data is in USD ($160–$1,290) — an international luxury ladder. The
 * business sells in BDT, Bangladesh-only, cash on delivery.
 *
 * A straight FX conversion (~120 BDT/USD) would price a coat at ৳106,800. That
 * is not merely expensive: it makes unsecured COD reckless, because a refused
 * parcel costs the garment plus round-trip courier. So instead we map the
 * catalogue onto a realistic *premium Bangladeshi* band while preserving every
 * product's position relative to the others.
 *
 *   BDT = USD × BDT_PER_USD, rounded to the nearest ৳50
 *
 * $160 → ৳1,900   ·   $520 → ৳6,250   ·   $890 → ৳10,700   ·   $1,290 → ৳15,500
 *
 * Change the one constant to reprice the entire catalogue. These are provisional
 * numbers on placeholder products; the admin panel is where real prices land.
 */
const BDT_PER_USD = 12;
const ROUND_TO_TAKA = 50;

/** USD (major units) → BDT in POISHA (minor units). Never a float. */
export function usdToBdtMinor(usd: number): number {
  const taka = Math.round((usd * BDT_PER_USD) / ROUND_TO_TAKA) * ROUND_TO_TAKA;
  return taka * 100; // ৳1 = 100 poisha
}

/** Compact, deterministic colour code for a SKU: "Noir" → "NOI". */
function colorCode(name: string): string {
  const clean = name.replace(/[^a-zA-Z]/g, "").toUpperCase();
  return (clean + "XXX").slice(0, 3);
}

/**
 * Deterministic so re-running the seed produces identical SKUs rather than a
 * second set of variants for the same garments.
 *   TC-014-M-CAM  →  product 14, size M, Camel
 */
function makeSku(productNumber: number, size: string, color: string): string {
  const n = String(productNumber).padStart(3, "0");
  const s = size.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  return `TC-${n}-${s}-${colorCode(color)}`;
}

/** Deterministic opening stock, so the seed is reproducible. */
function openingStock(index: number): number {
  return 6 + (index % 15); // 6–20
}

export interface SeedResult {
  brands: number;
  categories: number;
  collections: number;
  products: number;
  variants: number;
  media: number;
}

/**
 * Idempotent: safe to re-run. Products are matched on their slug, variants on
 * their SKU, so a second run updates rather than duplicating.
 */
export async function seedCatalog(db: Db): Promise<SeedResult> {
  const result: SeedResult = {
    brands: 0,
    categories: 0,
    collections: 0,
    products: 0,
    variants: 0,
    media: 0,
  };

  /* ── Taxonomy ─────────────────────────────────────────────────────────── */

  const brandNames = [...new Set(PRODUCTS.map((p) => p.brand))];
  await db
    .insert(brands)
    .values(brandNames.map((name) => ({ slug: slugify(name), name })))
    .onConflictDoNothing({ target: brands.slug });

  const categoryNames = [...new Set(PRODUCTS.map((p) => p.category))];
  await db
    .insert(categories)
    .values(
      categoryNames.map((name, i) => ({
        slug: slugify(name),
        name,
        position: i,
      })),
    )
    .onConflictDoNothing({ target: categories.slug });

  const collectionKeys = [
    ...new Set(PRODUCTS.map((p) => p.collection).filter((c): c is string => !!c)),
  ];
  if (collectionKeys.length > 0) {
    await db
      .insert(collections)
      .values(
        collectionKeys.map((key) => ({
          slug: key,
          name: key
            .split("-")
            .map((w) => (w.length > 0 ? w[0]!.toUpperCase() + w.slice(1) : w))
            .join(" "),
        })),
      )
      .onConflictDoNothing({ target: collections.slug });
  }

  const brandRows = await db.select({ id: brands.id, slug: brands.slug }).from(brands);
  const categoryRows = await db
    .select({ id: categories.id, slug: categories.slug })
    .from(categories);
  const collectionRows = await db
    .select({ id: collections.id, slug: collections.slug })
    .from(collections);

  const brandId = new Map(brandRows.map((r) => [r.slug, r.id]));
  const categoryId = new Map(categoryRows.map((r) => [r.slug, r.id]));
  const collectionId = new Map(collectionRows.map((r) => [r.slug, r.id]));

  result.brands = brandRows.length;
  result.categories = categoryRows.length;
  result.collections = collectionRows.length;

  /* ── Products, variants, media ────────────────────────────────────────── */

  for (const [i, p] of PRODUCTS.entries()) {
    const catId = categoryId.get(slugify(p.category));
    if (!catId) throw new Error(`Unknown category: ${p.category}`);

    const inserted = await db
      .insert(products)
      .values({
        slug: p.slug,
        name: p.name,
        brandId: brandId.get(slugify(p.brand)) ?? null,
        categoryId: catId,
        collectionId: p.collection
          ? (collectionId.get(p.collection) ?? null)
          : null,
        description: p.description,
        materials: p.materials,
        care: p.care,
        shipping: p.shipping,
        status: "active",
        featured: p.featured ? 1 : 0,
        rating: p.rating,
        reviewCount: p.reviewCount,
      })
      .onConflictDoUpdate({
        target: products.slug,
        set: { name: p.name, updatedAt: new Date() },
      })
      .returning({ id: products.id });

    const productId = inserted[0]!.id;
    result.products++;

    // Tags
    if (p.tags.length > 0) {
      await db
        .insert(productTags)
        .values(p.tags.map((tag) => ({ productId, tag })))
        .onConflictDoNothing();
    }

    // Media — replaced wholesale, so re-seeding never accumulates duplicates.
    await db.delete(productMedia).where(eq(productMedia.productId, productId));
    if (p.images.length > 0) {
      await db.insert(productMedia).values(
        p.images.map((url, position) => ({
          productId,
          url,
          alt: `${p.name} — view ${position + 1}`,
          position,
        })),
      );
      result.media += p.images.length;
    }

    // Variants: the cartesian product of sizes × colours, each with an identity.
    const priceMinor = usdToBdtMinor(p.price);
    const compareAtMinor = p.compareAtPrice
      ? usdToBdtMinor(p.compareAtPrice)
      : null;

    let v = 0;
    for (const size of p.sizes) {
      for (const color of p.colors) {
        const sku = makeSku(i + 1, size, color.name);

        const variant = await db
          .insert(productVariants)
          .values({
            productId,
            sku,
            size,
            colorName: color.name,
            colorHex: color.hex,
            priceMinor,
            compareAtMinor,
            status: "active",
          })
          .onConflictDoUpdate({
            target: productVariants.sku,
            set: { priceMinor, compareAtMinor },
          })
          .returning({ id: productVariants.id });

        const variantId = variant[0]!.id;
        result.variants++;

        // Opening stock. onConflictDoNothing so re-seeding never silently
        // resets stock that has since been sold or adjusted.
        await db
          .insert(inventory)
          .values({
            variantId,
            onHand: openingStock(i + v),
            reserved: 0,
            safetyStock: 3,
          })
          .onConflictDoNothing({ target: inventory.variantId });

        v++;
      }
    }
  }

  return result;
}
