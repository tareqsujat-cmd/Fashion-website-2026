import { asc, eq, sql } from "drizzle-orm";
import { getDb } from "../db/client";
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
import { MINOR_UNITS_PER_TAKA } from "@/lib/money";
import type {
  Category,
  Product,
  ProductColor,
  ProductTag,
  ProductVariantLite,
} from "@/lib/types";

/**
 * PUBLIC catalogue reads. No authentication, no permission check — this is the
 * shop window, and it is meant to be seen.
 *
 * Deliberately returns the existing `Product` shape. The storefront's components
 * (ProductCard, ProductDetail, QuickView, the shop filters) were written against
 * that type, so keeping it means the database swap is a change of *source*, not
 * a rewrite of the storefront. Fewer moving parts, fewer regressions.
 *
 * `price` is in whole TAKA (major units), not poisha. The database stores minor
 * units — the only correct way to hold money — but every catalogue price is a
 * whole number of taka (they are rounded to ৳50 at seed), so the division is
 * exact and cannot introduce float dust. Order totals will be computed in minor
 * units server-side and never trusted from here.
 *
 * These functions run in Server Components at BUILD time, so the storefront
 * stays statically generated. Nothing here reads cookies or headers, which is
 * what would silently force the whole site to dynamic rendering.
 */

/** One row per product, with its variants and media aggregated in SQL. */
const productSelect = {
  id: products.id,
  slug: products.slug,
  name: products.name,
  brand: brands.name,
  category: categories.name,
  collection: collections.slug,
  description: products.description,
  materials: products.materials,
  care: products.care,
  shipping: products.shipping,
  rating: products.rating,
  reviewCount: products.reviewCount,
  featured: products.featured,
  createdAt: products.createdAt,

  // Aggregates. json_agg + DISTINCT keeps this to a single round trip rather
  // than N+1 queries per product.
  priceMinor: sql<number>`min(${productVariants.priceMinor})`,
  compareAtMinor: sql<number | null>`max(${productVariants.compareAtMinor})`,
  available: sql<number>`coalesce(sum(${inventory.onHand} - ${inventory.reserved}), 0)`,
  sizes: sql<string[]>`coalesce(array_agg(distinct ${productVariants.size}), '{}')`,
  colors: sql<
    string[]
  >`coalesce(array_agg(distinct ${productVariants.colorName} || '|' || ${productVariants.colorHex}), '{}')`,
  /**
   * Every sellable variant, packed into one aggregate so the whole catalogue is
   * still a single query. The storefront needs variant IDENTITY: you buy a
   * variant, not a product plus some attributes, and the cart must carry the id
   * that checkout will price by.
   */
  variantRows: sql<string[]>`coalesce(array_agg(distinct
    ${productVariants.id} || '~' ||
    ${productVariants.sku} || '~' ||
    ${productVariants.size} || '~' ||
    ${productVariants.colorName} || '~' ||
    ${productVariants.priceMinor}::text || '~' ||
    greatest(coalesce(${inventory.onHand}, 0) - coalesce(${inventory.reserved}, 0), 0)::text
  ), '{}')`,
} as const;

type RawRow = {
  id: string;
  slug: string;
  name: string;
  brand: string | null;
  category: string;
  collection: string | null;
  description: string;
  materials: string | null;
  care: string | null;
  shipping: string | null;
  rating: number;
  reviewCount: number;
  featured: number;
  createdAt: Date;
  priceMinor: number;
  compareAtMinor: number | null;
  available: number;
  sizes: string[];
  colors: string[];
  variantRows: string[];
};

const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "One Size"];

function sortSizes(sizes: string[]): string[] {
  return [...sizes].sort((a, b) => {
    const ia = SIZE_ORDER.indexOf(a);
    const ib = SIZE_ORDER.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    // Numeric sizes (36, 38, 40…) sort naturally.
    const na = Number(a);
    const nb = Number(b);
    if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
    return a.localeCompare(b);
  });
}

function parseVariants(rows: string[]): ProductVariantLite[] {
  return rows
    .filter(Boolean)
    .map((r) => {
      const [id, sku, size, colorName, priceMinor, available] = r.split("~");
      return {
        id: id ?? "",
        sku: sku ?? "",
        size: size ?? "",
        colorName: colorName ?? "",
        price: Number(priceMinor ?? 0) / MINOR_UNITS_PER_TAKA,
        available: Number(available ?? 0),
      };
    })
    .sort((a, b) => a.sku.localeCompare(b.sku));
}

function toProduct(row: RawRow, images: string[], tags: ProductTag[]): Product {
  const colors: ProductColor[] = row.colors
    .filter(Boolean)
    .map((c) => {
      const [name, hex] = c.split("|");
      return { name: name ?? "", hex: hex ?? "#000000" };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    brand: row.brand ?? "Tareq and Co",
    category: row.category as Category,
    price: row.priceMinor / MINOR_UNITS_PER_TAKA,
    ...(row.compareAtMinor
      ? { compareAtPrice: row.compareAtMinor / MINOR_UNITS_PER_TAKA }
      : {}),
    currency: "BDT",
    description: row.description,
    details: row.materials ? [row.materials] : [],
    materials: row.materials ?? "",
    care: row.care ?? "",
    shipping: row.shipping ?? "",
    images,
    colors,
    sizes: sortSizes(row.sizes.filter(Boolean)),
    tags,
    rating: row.rating,
    reviewCount: row.reviewCount,
    // Derived from real stock, not a hardcoded boolean. This is the whole point
    // of the variant model: "in stock" is now a fact, not an assertion.
    inStock: row.available > 0,
    createdAt:
      row.createdAt instanceof Date
        ? row.createdAt.getTime()
        : new Date(row.createdAt).getTime(),
    ...(row.featured === 1 ? { featured: true } : {}),
    ...(row.collection ? { collection: row.collection } : {}),
    variants: parseVariants(row.variantRows),
  };
}

/** Every active product, ready to render. One query for rows, two for children. */
export async function getAllProducts(): Promise<Product[]> {
  const db = getDb();

  const rows = (await db
    .select(productSelect)
    .from(products)
    .leftJoin(brands, eq(brands.id, products.brandId))
    .innerJoin(categories, eq(categories.id, products.categoryId))
    .leftJoin(collections, eq(collections.id, products.collectionId))
    .leftJoin(productVariants, eq(productVariants.productId, products.id))
    .leftJoin(inventory, eq(inventory.variantId, productVariants.id))
    .where(eq(products.status, "active"))
    .groupBy(products.id, brands.name, categories.name, collections.slug)
    .orderBy(asc(products.name))) as unknown as RawRow[];

  const media = await db
    .select({
      productId: productMedia.productId,
      url: productMedia.url,
      position: productMedia.position,
    })
    .from(productMedia)
    .orderBy(asc(productMedia.position));

  const tags = await db
    .select({ productId: productTags.productId, tag: productTags.tag })
    .from(productTags);

  const mediaBy = new Map<string, string[]>();
  for (const m of media) {
    const list = mediaBy.get(m.productId) ?? [];
    list.push(m.url);
    mediaBy.set(m.productId, list);
  }

  const tagsBy = new Map<string, ProductTag[]>();
  for (const t of tags) {
    const list = tagsBy.get(t.productId) ?? [];
    list.push(t.tag as ProductTag);
    tagsBy.set(t.productId, list);
  }

  return rows.map((r) =>
    toProduct(r, mediaBy.get(r.id) ?? [], tagsBy.get(r.id) ?? []),
  );
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const all = await getAllProducts();
  return all.find((p) => p.slug === slug) ?? null;
}

/** Slugs for generateStaticParams — kept lean so the build does not over-fetch. */
export async function getAllProductSlugs(): Promise<string[]> {
  const db = getDb();
  const rows = await db
    .select({ slug: products.slug })
    .from(products)
    .where(eq(products.status, "active"))
    .orderBy(asc(products.slug));
  return rows.map((r) => r.slug);
}

export async function getCategories(): Promise<Category[]> {
  const db = getDb();
  const rows = await db
    .select({ name: categories.name })
    .from(categories)
    .orderBy(asc(categories.position));
  return rows.map((r) => r.name as Category);
}

export async function getBrandNames(): Promise<string[]> {
  const db = getDb();
  const rows = await db.select({ name: brands.name }).from(brands).orderBy(asc(brands.name));
  return rows.map((r) => r.name);
}

/** Real min/max across live variant prices, in whole taka. */
export async function getPriceBounds(): Promise<{ min: number; max: number }> {
  const db = getDb();
  const rows = await db
    .select({
      min: sql<number>`coalesce(min(${productVariants.priceMinor}), 0)`,
      max: sql<number>`coalesce(max(${productVariants.priceMinor}), 0)`,
    })
    .from(productVariants)
    .where(eq(productVariants.status, "active"));

  const r = rows[0];
  return {
    min: Math.floor((r?.min ?? 0) / MINOR_UNITS_PER_TAKA),
    max: Math.ceil((r?.max ?? 0) / MINOR_UNITS_PER_TAKA),
  };
}

/* ── Convenience selectors, mirroring the old lib/products.ts API ───────────*/

export async function getByTag(tag: ProductTag, limit?: number): Promise<Product[]> {
  const all = await getAllProducts();
  const hit = all.filter((p) => p.tags.includes(tag));
  return limit ? hit.slice(0, limit) : hit;
}

export async function getFeatured(limit = 6): Promise<Product[]> {
  const all = await getAllProducts();
  return all.filter((p) => p.featured).slice(0, limit);
}

export async function getByCategory(
  category: Category,
  limit?: number,
): Promise<Product[]> {
  const all = await getAllProducts();
  const hit = all.filter((p) => p.category === category);
  return limit ? hit.slice(0, limit) : hit;
}

export async function getRelated(product: Product, limit = 4): Promise<Product[]> {
  const all = await getAllProducts();
  return all
    .filter((p) => p.id !== product.id && p.category === product.category)
    .slice(0, limit);
}
