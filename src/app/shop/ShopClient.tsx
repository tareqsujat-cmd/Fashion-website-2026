"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { PiSlidersHorizontalLight, PiXLight } from "react-icons/pi";
import type { Category, Product, ProductTag } from "@/lib/types";
import ProductCard from "@/components/product/ProductCard";
import Reveal from "@/components/ui/Reveal";
import { useWishlist } from "@/store/useStore";
import { cn } from "@/lib/utils";
import { pageLenis } from "@/lib/lenis";
import { useFocusTrap } from "@/hooks/useFocusTrap";

/**
 * Client-side filtering over the statically-delivered catalogue.
 *
 * The URL carries every filter (category, tag, price, collection, sort) so
 * the mega-menu's deep links, back/forward and shared URLs all land on the
 * same wall. Deliberately NOT useSearchParams: that would opt this whole
 * subtree out of static prerendering and ship /shop as an empty shell —
 * the grid must exist in the HTML for crawlers and first paint. Instead
 * the server renders the full unfiltered wall, and the filter state syncs
 * from location.search after hydration (native history for updates).
 *
 * Tags and price live in the Refine drawer, available at EVERY viewport —
 * the previous build hid tag filters below xl, leaving phones unable to
 * reach the mega-menu's own ?tag= links.
 */

const TAGS: ProductTag[] = ["New", "Bestseller", "Trending", "Limited", "Sale"];

const SORTS = [
  { key: "featured", label: "Featured" },
  { key: "price-asc", label: "Price · Low to High" },
  { key: "price-desc", label: "Price · High to Low" },
  { key: "name", label: "Alphabetical" },
] as const;

type SortKey = (typeof SORTS)[number]["key"];

/** Encoded as `min-max` in the `price` param; an empty max means "and up". */
const PRICE_BANDS = [
  { key: "0-5000", label: "Under ৳5,000" },
  { key: "5000-10000", label: "৳5,000 – 10,000" },
  { key: "10000-15000", label: "৳10,000 – 15,000" },
  { key: "15000-", label: "Above ৳15,000" },
] as const;

function inBand(price: number, band: string): boolean {
  const [lo, hi] = band.split("-");
  const min = Number(lo || 0);
  const max = hi ? Number(hi) : Infinity;
  return price >= min && price < max;
}

export default function ShopClient({
  products,
  categories,
}: {
  products: Product[];
  categories: Category[];
}) {
  const [query, setQuery] = useState<URLSearchParams | null>(null);
  const [refineOpen, setRefineOpen] = useState(false);
  const refineRef = useRef<HTMLElement>(null);
  useFocusTrap(refineRef, refineOpen);

  useEffect(() => {
    const read = () => setQuery(new URLSearchParams(window.location.search));
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);

  useEffect(() => {
    if (!refineOpen) return;
    document.documentElement.style.overflow = "hidden";
    pageLenis()?.stop();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setRefineOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.style.overflow = "";
      pageLenis()?.start();
      window.removeEventListener("keydown", onKey);
    };
  }, [refineOpen]);

  const wishIds = useWishlist((s) => s.ids);
  const category = query?.get("category") ?? null;
  const tag = query?.get("tag") ?? null;
  const price = query?.get("price") ?? null;
  const collection = query?.get("collection") ?? null;
  const saved = query?.get("saved") === "1";
  const sort = (query?.get("sort") ?? "featured") as SortKey;
  const activeCount =
    [category, tag, price, collection].filter(Boolean).length + (saved ? 1 : 0);

  const applyQuery = (next: URLSearchParams) => {
    const qs = next.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
    setQuery(next);
  };

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(query?.toString() ?? "");
    if (value === null) next.delete(key);
    else next.set(key, value);
    applyQuery(next);
  };

  const shown = useMemo(() => {
    let list = products;
    if (saved) list = list.filter((p) => wishIds.includes(p.id));
    if (category) list = list.filter((p) => p.category === category);
    if (tag) list = list.filter((p) => p.tags.includes(tag as ProductTag));
    if (price) list = list.filter((p) => inBand(p.price, price));
    if (collection) list = list.filter((p) => p.collection === collection);

    switch (sort) {
      case "price-asc":
        return [...list].sort((a, b) => a.price - b.price);
      case "price-desc":
        return [...list].sort((a, b) => b.price - a.price);
      case "name":
        return [...list].sort((a, b) => a.name.localeCompare(b.name));
      default:
        return [...list].sort(
          (a, b) => Number(b.featured ?? false) - Number(a.featured ?? false),
        );
    }
  }, [products, saved, wishIds, category, tag, price, collection, sort]);

  const chip = (active: boolean) =>
    cn(
      "rounded-full border px-5 py-2 font-sans-luxe text-[10px] uppercase tracking-wide-luxe",
      "transition-colors duration-300 whitespace-nowrap",
      active
        ? "border-gold/70 bg-gold/10 text-gold-soft"
        : "border-cream/15 text-mist hover:border-cream/35 hover:text-cream",
    );

  const drawerHeading = "font-sans-luxe text-[10px] uppercase tracking-luxe text-gold";

  return (
    <>
      {/* Filter rail */}
      <div className="container-luxe sticky top-20 z-40 md:top-24">
        <div className="frost -mx-2 mt-10 flex flex-wrap items-center gap-3 rounded-2xl px-5 py-4 md:px-6">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setParam("category", null)}
              className={chip(!category)}
            >
              All
            </button>
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setParam("category", category === c ? null : c)}
                className={chip(category === c)}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setRefineOpen(true)}
              className={cn(chip(activeCount > 0), "flex items-center gap-2")}
              aria-haspopup="dialog"
            >
              <PiSlidersHorizontalLight aria-hidden className="h-4 w-4" />
              Refine
              {activeCount > 0 && <span aria-hidden>· {activeCount}</span>}
            </button>
            <label className="hidden items-center gap-2 md:flex">
              <span className="sr-only">Sort by</span>
              <select
                value={sort}
                onChange={(e) =>
                  setParam("sort", e.target.value === "featured" ? null : e.target.value)
                }
                className="rounded-full border border-cream/15 bg-transparent px-4 py-2 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-mist transition-colors hover:border-cream/35 [&>option]:bg-ink [&>option]:text-cream"
              >
                {SORTS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </div>

      {/* Refine drawer — same frost material as the bag, every viewport. */}
      <AnimatePresence>
        {refineOpen && (
          <div className="fixed inset-0 z-[160]" role="dialog" aria-modal="true" aria-label="Refine the collection">
            <motion.button
              type="button"
              aria-label="Close refinements"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4 }}
              onClick={() => setRefineOpen(false)}
              className="absolute inset-0 bg-scrim/70"
            />
            <motion.aside
              ref={refineRef}
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="frost grain absolute inset-y-0 right-0 flex w-full max-w-[400px] flex-col"
            >
              <div className="flex items-center justify-between border-b border-cream/10 px-7 py-6">
                <h2 className="font-display text-2xl font-light text-cream">Refine</h2>
                <button
                  type="button"
                  onClick={() => setRefineOpen(false)}
                  aria-label="Close"
                  className="rounded-full p-2 text-fog transition-colors hover:text-gold-soft"
                >
                  <PiXLight className="h-6 w-6" />
                </button>
              </div>

              <div className="flex-1 space-y-9 overflow-y-auto px-7 py-8">
                <section>
                  <h3 className={drawerHeading}>The Edits</h3>
                  <div className="mt-4 flex flex-wrap gap-2.5">
                    {TAGS.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setParam("tag", tag === t ? null : t)}
                        className={chip(tag === t)}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </section>

                <section>
                  <h3 className={drawerHeading}>Yours</h3>
                  <div className="mt-4">
                    <button
                      type="button"
                      onClick={() => setParam("saved", saved ? null : "1")}
                      className={chip(saved)}
                    >
                      Saved pieces{wishIds.length > 0 ? ` · ${wishIds.length}` : ""}
                    </button>
                  </div>
                </section>

                <section>
                  <h3 className={drawerHeading}>Price</h3>
                  <div className="mt-4 flex flex-wrap gap-2.5">
                    {PRICE_BANDS.map((b) => (
                      <button
                        key={b.key}
                        type="button"
                        onClick={() => setParam("price", price === b.key ? null : b.key)}
                        className={chip(price === b.key)}
                      >
                        {b.label}
                      </button>
                    ))}
                  </div>
                </section>

                <section>
                  <h3 className={drawerHeading}>Order By</h3>
                  <div className="mt-4 flex flex-wrap gap-2.5">
                    {SORTS.map((s) => (
                      <button
                        key={s.key}
                        type="button"
                        onClick={() => setParam("sort", s.key === "featured" ? null : s.key)}
                        className={chip(sort === s.key)}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </section>
              </div>

              <div className="pb-safe border-t border-cream/10 px-7 pt-5">
                <div className="flex items-center justify-between gap-4 pb-4">
                  <button
                    type="button"
                    onClick={() => applyQuery(new URLSearchParams())}
                    className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash transition-colors hover:text-cream"
                  >
                    Clear all
                  </button>
                  <button
                    type="button"
                    onClick={() => setRefineOpen(false)}
                    className="rounded-full bg-gold px-8 py-3 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-navy-deep transition-all hover:brightness-105"
                  >
                    View {shown.length} piece{shown.length === 1 ? "" : "s"}
                  </button>
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Wall */}
      <section aria-label="Products" className="container-luxe pb-28 pt-12 md:pb-40">
        <p className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash" aria-live="polite">
          {shown.length === 0
            ? "Nothing hangs here"
            : `${shown.length} piece${shown.length > 1 ? "s" : ""}`}
          {collection && " · The Noir Edit"}
          {saved && " · Saved"}
          {tag && ` · ${tag}`}
          {price && ` · ${PRICE_BANDS.find((b) => b.key === price)?.label ?? ""}`}
        </p>

        {shown.length === 0 ? (
          <div className="flex flex-col items-center gap-8 py-32 text-center">
            <p className="max-w-md font-display text-2xl font-light italic text-mist">
              This particular rail is empty at the moment.
            </p>
            <button
              type="button"
              onClick={() => applyQuery(new URLSearchParams())}
              className="font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-gold transition-colors hover:text-gold-soft"
            >
              View everything →
            </button>
          </div>
        ) : (
          <div className="mt-10 grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {shown.map((p, i) => (
              <Reveal key={p.id} delay={(i % 4) * 0.05}>
                <ProductCard product={p} priority={i < 4} />
              </Reveal>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
