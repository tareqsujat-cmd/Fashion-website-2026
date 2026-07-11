import { and, asc, count, desc, eq, ilike, or, sql } from "drizzle-orm";
import type { Db } from "../auth/seed";
import {
  brands,
  categories,
  inventory,
  productVariants,
  products,
} from "../db/catalog";
import { PERMISSIONS, requirePermission } from "../auth/rbac";
import type { AdminPrincipal } from "../auth/rbac";

/**
 * Data-access layer for the catalogue.
 *
 * EVERY function here begins with `requirePermission()`. This is the only place
 * authorisation is decided — not in the page, not in the proxy. The proxy merely
 * checks that a cookie exists; a page that forgot to check would otherwise be a
 * silent hole. `requirePermission` throws rather than returning a boolean, so a
 * forgotten guard fails closed (a 500) instead of open (a 200 with data).
 *
 * Pagination is cursor-free but LIMIT/OFFSET here because an admin table is
 * bounded and jumps to arbitrary pages. Customer-facing lists will use cursors,
 * where OFFSET degrades and skips rows under concurrent inserts.
 */

export interface ProductRow {
  id: string;
  slug: string;
  name: string;
  status: "draft" | "active" | "archived";
  featured: boolean;
  brand: string | null;
  category: string;
  variantCount: number;
  /** Minor units (poisha). Lowest price across the product's variants. */
  priceMinor: number;
  onHand: number;
  reserved: number;
  /** Variants at or below their safety threshold. */
  lowStockVariants: number;
}

export interface ProductListOptions {
  query?: string;
  status?: "draft" | "active" | "archived";
  page?: number;
  perPage?: number;
  sort?: "name" | "stock" | "price";
}

export interface ProductList {
  rows: ProductRow[];
  total: number;
  page: number;
  perPage: number;
  pageCount: number;
}

export async function listProducts(
  db: Db,
  principal: AdminPrincipal | null,
  opts: ProductListOptions = {},
): Promise<ProductList> {
  requirePermission(principal, PERMISSIONS.PRODUCT_READ);

  const page = Math.max(1, opts.page ?? 1);
  const perPage = Math.min(100, Math.max(5, opts.perPage ?? 20));
  const offset = (page - 1) * perPage;

  const filters = [];
  if (opts.query?.trim()) {
    const q = `%${opts.query.trim()}%`;
    // ilike is safe here: drizzle parameterises the value, so this is not
    // string-concatenated SQL.
    filters.push(or(ilike(products.name, q), ilike(products.slug, q)));
  }
  if (opts.status) filters.push(eq(products.status, opts.status));
  const where = filters.length > 0 ? and(...filters) : undefined;

  const totalRows = await db
    .select({ n: count() })
    .from(products)
    .where(where);
  const total = Number(totalRows[0]?.n ?? 0);

  // Aggregate stock and price per product in one pass, rather than N+1 queries.
  const priceExpr = sql<number>`min(${productVariants.priceMinor})`;
  const onHandExpr = sql<number>`coalesce(sum(${inventory.onHand}), 0)`;
  const reservedExpr = sql<number>`coalesce(sum(${inventory.reserved}), 0)`;
  const lowExpr = sql<number>`
    coalesce(sum(case
      when ${inventory.onHand} - ${inventory.reserved} <= ${inventory.safetyStock}
      then 1 else 0 end), 0)`;

  const orderBy =
    opts.sort === "stock"
      ? asc(onHandExpr)
      : opts.sort === "price"
        ? desc(priceExpr)
        : asc(products.name);

  const rows = await db
    .select({
      id: products.id,
      slug: products.slug,
      name: products.name,
      status: products.status,
      featured: products.featured,
      brand: brands.name,
      category: categories.name,
      variantCount: count(productVariants.id),
      priceMinor: priceExpr,
      onHand: onHandExpr,
      reserved: reservedExpr,
      lowStockVariants: lowExpr,
    })
    .from(products)
    .leftJoin(brands, eq(brands.id, products.brandId))
    .innerJoin(categories, eq(categories.id, products.categoryId))
    .leftJoin(productVariants, eq(productVariants.productId, products.id))
    .leftJoin(inventory, eq(inventory.variantId, productVariants.id))
    .where(where)
    .groupBy(products.id, brands.name, categories.name)
    .orderBy(orderBy)
    .limit(perPage)
    .offset(offset);

  return {
    rows: rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      status: r.status,
      featured: r.featured === 1,
      brand: r.brand,
      category: r.category,
      variantCount: Number(r.variantCount),
      priceMinor: Number(r.priceMinor ?? 0),
      onHand: Number(r.onHand),
      reserved: Number(r.reserved),
      lowStockVariants: Number(r.lowStockVariants),
    })),
    total,
    page,
    perPage,
    pageCount: Math.max(1, Math.ceil(total / perPage)),
  };
}

export interface CatalogueStats {
  products: number;
  activeProducts: number;
  variants: number;
  unitsOnHand: number;
  unitsReserved: number;
  lowStockVariants: number;
  outOfStockVariants: number;
  /** Retail value of stock on hand, in minor units. */
  stockValueMinor: number;
}

export async function catalogueStats(
  db: Db,
  principal: AdminPrincipal | null,
): Promise<CatalogueStats> {
  requirePermission(principal, PERMISSIONS.INVENTORY_READ);

  const p = await db
    .select({
      total: count(),
      active: sql<number>`coalesce(sum(case when ${products.status} = 'active' then 1 else 0 end), 0)`,
    })
    .from(products);

  const v = await db
    .select({
      variants: count(),
      onHand: sql<number>`coalesce(sum(${inventory.onHand}), 0)`,
      reserved: sql<number>`coalesce(sum(${inventory.reserved}), 0)`,
      low: sql<number>`coalesce(sum(case
        when ${inventory.onHand} - ${inventory.reserved} <= ${inventory.safetyStock}
         and ${inventory.onHand} - ${inventory.reserved} > 0
        then 1 else 0 end), 0)`,
      out: sql<number>`coalesce(sum(case
        when ${inventory.onHand} - ${inventory.reserved} <= 0
        then 1 else 0 end), 0)`,
      value: sql<number>`coalesce(sum(${inventory.onHand} * ${productVariants.priceMinor}), 0)`,
    })
    .from(productVariants)
    .leftJoin(inventory, eq(inventory.variantId, productVariants.id));

  return {
    products: Number(p[0]?.total ?? 0),
    activeProducts: Number(p[0]?.active ?? 0),
    variants: Number(v[0]?.variants ?? 0),
    unitsOnHand: Number(v[0]?.onHand ?? 0),
    unitsReserved: Number(v[0]?.reserved ?? 0),
    lowStockVariants: Number(v[0]?.low ?? 0),
    outOfStockVariants: Number(v[0]?.out ?? 0),
    stockValueMinor: Number(v[0]?.value ?? 0),
  };
}

export interface VariantRow {
  id: string;
  sku: string;
  size: string;
  colorName: string;
  colorHex: string;
  priceMinor: number;
  compareAtMinor: number | null;
  onHand: number;
  reserved: number;
  safetyStock: number;
}

export interface ProductDetail {
  id: string;
  slug: string;
  name: string;
  status: "draft" | "active" | "archived";
  description: string;
  brand: string | null;
  category: string;
  variants: VariantRow[];
}

export async function getProductDetail(
  db: Db,
  principal: AdminPrincipal | null,
  slug: string,
): Promise<ProductDetail | null> {
  requirePermission(principal, PERMISSIONS.PRODUCT_READ);

  const rows = await db
    .select({
      id: products.id,
      slug: products.slug,
      name: products.name,
      status: products.status,
      description: products.description,
      brand: brands.name,
      category: categories.name,
    })
    .from(products)
    .leftJoin(brands, eq(brands.id, products.brandId))
    .innerJoin(categories, eq(categories.id, products.categoryId))
    .where(eq(products.slug, slug))
    .limit(1);

  const product = rows[0];
  if (!product) return null;

  const variants = await db
    .select({
      id: productVariants.id,
      sku: productVariants.sku,
      size: productVariants.size,
      colorName: productVariants.colorName,
      colorHex: productVariants.colorHex,
      priceMinor: productVariants.priceMinor,
      compareAtMinor: productVariants.compareAtMinor,
      onHand: inventory.onHand,
      reserved: inventory.reserved,
      safetyStock: inventory.safetyStock,
    })
    .from(productVariants)
    .leftJoin(inventory, eq(inventory.variantId, productVariants.id))
    .where(eq(productVariants.productId, product.id))
    .orderBy(asc(productVariants.sku));

  return {
    ...product,
    variants: variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      size: v.size,
      colorName: v.colorName,
      colorHex: v.colorHex,
      priceMinor: v.priceMinor,
      compareAtMinor: v.compareAtMinor,
      onHand: v.onHand ?? 0,
      reserved: v.reserved ?? 0,
      safetyStock: v.safetyStock ?? 0,
    })),
  };
}
