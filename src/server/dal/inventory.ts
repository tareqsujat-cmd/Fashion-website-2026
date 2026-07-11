import { asc, eq, sql } from "drizzle-orm";
import type { Db } from "../auth/seed";
import { inventory, productVariants, products } from "../db/catalog";
import { PERMISSIONS, requirePermission } from "../auth/rbac";
import type { AdminPrincipal } from "../auth/rbac";

export interface StockRow {
  variantId: string;
  sku: string;
  productName: string;
  productSlug: string;
  size: string;
  colorName: string;
  colorHex: string;
  priceMinor: number;
  onHand: number;
  reserved: number;
  available: number;
  safetyStock: number;
}

/**
 * Stock, most urgent first.
 *
 * An inventory screen sorted alphabetically is decoration. Sorting by
 * *available* ascending puts what is about to run out at the top, which is the
 * only question this page exists to answer.
 */
export async function listStock(
  db: Db,
  principal: AdminPrincipal | null,
  opts: { onlyAlerts?: boolean; limit?: number } = {},
): Promise<StockRow[]> {
  requirePermission(principal, PERMISSIONS.INVENTORY_READ);

  const available = sql<number>`${inventory.onHand} - ${inventory.reserved}`;

  const rows = await db
    .select({
      variantId: productVariants.id,
      sku: productVariants.sku,
      productName: products.name,
      productSlug: products.slug,
      size: productVariants.size,
      colorName: productVariants.colorName,
      colorHex: productVariants.colorHex,
      priceMinor: productVariants.priceMinor,
      onHand: inventory.onHand,
      reserved: inventory.reserved,
      safetyStock: inventory.safetyStock,
      available,
    })
    .from(inventory)
    .innerJoin(productVariants, eq(productVariants.id, inventory.variantId))
    .innerJoin(products, eq(products.id, productVariants.productId))
    .where(
      opts.onlyAlerts
        ? sql`${inventory.onHand} - ${inventory.reserved} <= ${inventory.safetyStock}`
        : undefined,
    )
    .orderBy(asc(available), asc(productVariants.sku))
    .limit(Math.min(500, opts.limit ?? 100));

  return rows.map((r) => ({
    variantId: r.variantId,
    sku: r.sku,
    productName: r.productName,
    productSlug: r.productSlug,
    size: r.size,
    colorName: r.colorName,
    colorHex: r.colorHex,
    priceMinor: r.priceMinor,
    onHand: r.onHand,
    reserved: r.reserved,
    available: Number(r.available),
    safetyStock: r.safetyStock,
  }));
}
