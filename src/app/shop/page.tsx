import type { Metadata } from "next";
import type { Category, Product } from "@/lib/types";
import { getAllProducts, getCategories } from "@/server/dal/catalog-public";
import ShopClient from "./ShopClient";

export const metadata: Metadata = {
  title: "The Collection",
  description:
    "The full Tareq & Co collection — outerwear, tailoring, knitwear and accessories, hand-finished in natural fibres.",
};

/**
 * The collection page. The catalogue is fetched once at build time; every
 * filter is applied client-side against that list, so the page stays fully
 * static and filter links (/shop?category=Outerwear) cost nothing to follow.
 */
async function loadCatalogue(): Promise<{
  products: Product[];
  categories: Category[];
}> {
  try {
    const [products, categories] = await Promise.all([
      getAllProducts(),
      getCategories(),
    ]);
    return { products, categories };
  } catch {
    return { products: [], categories: [] };
  }
}

export default async function ShopPage() {
  const { products, categories } = await loadCatalogue();

  return (
    <div className="pt-24 md:pt-28">
      {/* Opening band */}
      <header className="container-luxe pb-4 pt-16 md:pt-24">
        <p className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
          The House Catalogue
        </p>
        <div aria-hidden className="gold-rule mt-5 w-24" />
        <h1 className="mt-7 max-w-3xl font-display text-5xl font-light leading-[1.05] text-cream md:text-7xl">
          The Collection
        </h1>
        <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-mist">
          Every piece the atelier currently holds. Cut in small numbers,
          hand-finished, and priced for what they are — investments.
        </p>
      </header>

      <ShopClient products={products} categories={categories} />
    </div>
  );
}
