"use client";

import { useMemo, useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { FiGrid, FiList, FiSliders, FiX, FiSearch } from "react-icons/fi";
import type { Category, Product, ProductTag } from "@/lib/types";
import ProductCard from "@/components/ui/ProductCard";
import TextReveal from "@/components/ui/TextReveal";
import FilterPanel from "./FilterPanel";
import type { Facets } from "./FilterPanel";
import { cn } from "@/lib/utils";

export type SortKey =
  | "featured"
  | "price-asc"
  | "price-desc"
  | "rating"
  | "newest";

export interface Filters {
  categories: Category[];
  tags: ProductTag[];
  sizes: string[];
  brands: string[];
  colors: string[];
  maxPrice: number;
  inStockOnly: boolean;
  query: string;
}

const emptyFilters = (maxPrice: number): Filters => ({
  categories: [],
  tags: [],
  sizes: [],
  brands: [],
  colors: [],
  maxPrice,
  inStockOnly: false,
  query: "",
});

/**
 * The catalogue arrives as props from the server page, which reads Postgres.
 * A client component cannot query a database — that is the whole constraint
 * this refactor exists to satisfy. It also means `inStock` here is now derived
 * from real variant stock rather than a hardcoded boolean.
 */
interface Props {
  products: Product[];
  facets: Facets;
}

export default function ShopClient({ products, facets }: Props) {
  const PRODUCTS = products;
  const CATEGORIES = facets.categories;
  const ALL_TAGS = facets.tags;
  const PRICE_BOUNDS = facets.priceBounds;

  const params = useSearchParams();
  const [filters, setFilters] = useState<Filters>(() =>
    emptyFilters(PRICE_BOUNDS.max),
  );
  const [sort, setSort] = useState<SortKey>("featured");
  const [layout, setLayout] = useState<"grid" | "list">("grid");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Seed filters from URL on mount / param change.
  useEffect(() => {
    const category = params.get("category") as Category | null;
    const tag = params.get("tag") as ProductTag | null;
    // Sync filter state from the URL query (external source of truth).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFilters((f) => ({
      ...emptyFilters(PRICE_BOUNDS.max),
      ...f,
      categories: category && CATEGORIES.includes(category) ? [category] : [],
      tags: tag && ALL_TAGS.includes(tag) ? [tag] : [],
    }));
  }, [params, PRICE_BOUNDS.max, CATEGORIES, ALL_TAGS]);

  const filtered = useMemo(() => {
    const list = PRODUCTS.filter((p) => {
      if (filters.categories.length && !filters.categories.includes(p.category))
        return false;
      if (filters.tags.length && !filters.tags.some((t) => p.tags.includes(t)))
        return false;
      if (filters.sizes.length && !filters.sizes.some((s) => p.sizes.includes(s)))
        return false;
      if (filters.brands.length && !filters.brands.includes(p.brand))
        return false;
      if (
        filters.colors.length &&
        !filters.colors.some((c) => p.colors.some((pc) => pc.name === c))
      )
        return false;
      if (p.price > filters.maxPrice) return false;
      if (filters.inStockOnly && !p.inStock) return false;
      if (
        filters.query &&
        !`${p.name} ${p.brand} ${p.category}`
          .toLowerCase()
          .includes(filters.query.toLowerCase())
      )
        return false;
      return true;
    });

    switch (sort) {
      case "price-asc":
        return [...list].sort((a, b) => a.price - b.price);
      case "price-desc":
        return [...list].sort((a, b) => b.price - a.price);
      case "rating":
        return [...list].sort((a, b) => b.rating - a.rating);
      case "newest":
        return [...list].sort(
          (a, b) =>
            Number(b.tags.includes("New")) - Number(a.tags.includes("New")),
        );
      default:
        return [...list].sort(
          (a, b) => Number(!!b.featured) - Number(!!a.featured),
        );
    }
  }, [filters, sort, PRODUCTS]);

  const activeCount =
    filters.categories.length +
    filters.tags.length +
    filters.sizes.length +
    filters.brands.length +
    filters.colors.length +
    (filters.inStockOnly ? 1 : 0) +
    (filters.maxPrice < PRICE_BOUNDS.max ? 1 : 0);

  return (
    <>
      {/* Header */}
      <header className="container-luxe pb-10 pt-16 md:pt-24">
        <span className="flex items-center gap-3 font-sans-luxe text-[11px] uppercase tracking-luxe text-gold">
          <span className="h-px w-8 bg-gold/60" /> The Collection
        </span>
        <TextReveal
          as="h1"
          text="Shop Tareq and Co"
          className="mt-4 font-display text-5xl text-cream md:text-7xl"
        />
        <p className="mt-4 max-w-xl text-sm text-mist">
          {PRODUCTS.length} pieces, each made to endure. Refine by category,
          size, colour and price.
        </p>
      </header>

      <div className="container-luxe flex flex-col gap-10 pb-24 lg:flex-row">
        {/* Desktop filters */}
        <aside className="hidden w-64 shrink-0 lg:block">
          <div className="sticky top-28">
            <FilterPanel
              facets={facets}
              filters={filters}
              setFilters={setFilters}
              onClear={() => setFilters(emptyFilters(PRICE_BOUNDS.max))}
              activeCount={activeCount}
            />
          </div>
        </aside>

        {/* Main */}
        <div className="flex-1">
          {/* Toolbar */}
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileFiltersOpen(true)}
                className="flex items-center gap-2 rounded-full border border-white/20 px-4 py-2.5 font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-cream lg:hidden"
              >
                <FiSliders size={14} /> Filters
                {activeCount > 0 && (
                  <span className="grid h-4 w-4 place-items-center rounded-full bg-gold text-[9px] text-noir">
                    {activeCount}
                  </span>
                )}
              </button>
              <span className="font-sans-luxe text-xs text-mist">
                {filtered.length} result{filtered.length !== 1 && "s"}
              </span>
            </div>

            <div className="flex items-center gap-3">
              {/* Inline search */}
              <div className="hidden items-center gap-2 rounded-full border border-white/15 px-4 py-2 sm:flex">
                <FiSearch className="text-ash" size={14} />
                <input
                  value={filters.query}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, query: e.target.value }))
                  }
                  placeholder="Search"
                  // A placeholder is not a reliable accessible name (it vanishes
                  // on input and some AT ignore it entirely).
                  aria-label="Search products"
                  className="w-28 bg-transparent font-body text-xs text-cream placeholder:text-ash focus:outline-none"
                />
              </div>

              {/* Sort */}
              <div className="relative">
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as SortKey)}
                  aria-label="Sort products"
                  className="appearance-none rounded-full border border-white/15 bg-noir/60 px-4 py-2.5 pr-8 font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-cream focus:border-gold focus:outline-none"
                >
                  <option value="featured">Featured</option>
                  <option value="newest">Newest</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="rating">Top Rated</option>
                </select>
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gold">
                  ▾
                </span>
              </div>

              {/* Layout toggle */}
              <div className="flex overflow-hidden rounded-full border border-white/15">
                <button
                  onClick={() => setLayout("grid")}
                  aria-label="Grid view"
                  className={cn(
                    "px-3 py-2.5 transition-colors",
                    layout === "grid"
                      ? "bg-cream text-noir"
                      : "text-cream hover:bg-white/5",
                  )}
                >
                  <FiGrid size={14} />
                </button>
                <button
                  onClick={() => setLayout("list")}
                  aria-label="List view"
                  className={cn(
                    "px-3 py-2.5 transition-colors",
                    layout === "list"
                      ? "bg-cream text-noir"
                      : "text-cream hover:bg-white/5",
                  )}
                >
                  <FiList size={14} />
                </button>
              </div>
            </div>
          </div>

          {/* Results */}
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-4 py-24 text-center">
              <p className="font-display text-2xl text-cream">No pieces found</p>
              <p className="max-w-sm text-sm text-mist">
                Try adjusting your filters to discover more of the collection.
              </p>
              <button
                onClick={() => setFilters(emptyFilters(PRICE_BOUNDS.max))}
                className="mt-2 rounded-full bg-cream px-6 py-3 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-noir hover:bg-gold"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <motion.div
              layout
              className={cn(
                layout === "grid"
                  ? "grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-3"
                  : "flex flex-col",
              )}
            >
              <AnimatePresence mode="popLayout">
                {filtered.map((p, i) => (
                  <motion.div
                    key={p.id}
                    layout
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.4 }}
                  >
                    <ProductCard product={p} index={i} layout={layout} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
          )}
        </div>
      </div>

      {/* Mobile filter drawer */}
      <AnimatePresence>
        {mobileFiltersOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[115] lg:hidden"
          >
            <div
              className="absolute inset-0 bg-noir/70 backdrop-blur-sm"
              onClick={() => setMobileFiltersOpen(false)}
            />
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="absolute left-0 top-0 h-full w-[85%] max-w-sm overflow-y-auto border-r border-white/10 bg-ink p-6 pb-safe"
            >
              <div className="mb-6 flex items-center justify-between">
                <h2 className="font-display text-2xl text-cream">Filters</h2>
                <button
                  onClick={() => setMobileFiltersOpen(false)}
                  aria-label="Close filters"
                  className="text-cream"
                >
                  <FiX size={22} />
                </button>
              </div>
              <FilterPanel
                facets={facets}
                filters={filters}
                setFilters={setFilters}
                onClear={() => setFilters(emptyFilters(PRICE_BOUNDS.max))}
                activeCount={activeCount}
              />
              <button
                onClick={() => setMobileFiltersOpen(false)}
                className="mt-8 w-full rounded-full bg-cream py-4 font-sans-luxe text-xs uppercase tracking-wide-luxe text-noir"
              >
                Show {filtered.length} results
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
