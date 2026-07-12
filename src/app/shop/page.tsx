import type { Metadata } from "next";
import { Suspense } from "react";
import ShopClient from "@/components/shop/ShopClient";
import type { Facets } from "@/components/shop/FilterPanel";
import { getAllProducts, getPriceBounds } from "@/server/dal/catalog-public";
import type { Category, ProductColor, ProductTag } from "@/lib/types";

export const metadata: Metadata = {
  title: "Shop the Collection",
  description:
    "Explore the full Tareq and Co collection — outerwear, tailoring, knitwear, footwear and accessories. Filter by category, size, colour and price.",
};

/**
 * Server Component. Reads Postgres, then hands the catalogue to the client
 * component that does the filtering.
 *
 * Nothing here touches cookies or headers, so the page is STILL statically
 * generated at build time — swapping the data source did not change the
 * rendering mode. `revalidate` regenerates it hourly, so an admin price change
 * reaches the shop without a redeploy.
 */
export const revalidate = 3600;

export default async function ShopPage() {
  const [products, priceBounds] = await Promise.all([
    getAllProducts(),
    getPriceBounds(),
  ]);

  // Facets derived from what is actually in the catalogue, rather than a
  // hardcoded list that can silently drift from reality.
  const colorMap = new Map<string, ProductColor>();
  for (const p of products) {
    for (const c of p.colors) if (!colorMap.has(c.name)) colorMap.set(c.name, c);
  }

  const facets: Facets = {
    categories: [...new Set(products.map((p) => p.category))].sort() as Category[],
    tags: [...new Set(products.flatMap((p) => p.tags))].sort() as ProductTag[],
    brands: [...new Set(products.map((p) => p.brand))].sort(),
    colors: [...colorMap.values()].sort((a, b) => a.name.localeCompare(b.name)),
    sizes: [...new Set(products.flatMap((p) => p.sizes))],
    priceBounds,
  };

  return (
    <Suspense fallback={<div className="container-luxe py-32" />}>
      <ShopClient products={products} facets={facets} />
    </Suspense>
  );
}
