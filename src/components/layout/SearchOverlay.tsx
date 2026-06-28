"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { HiXMark, HiMagnifyingGlass } from "react-icons/hi2";
import { searchProducts, CATEGORIES, getByTag } from "@/lib/products";
import { useUI } from "@/store/useStore";
import { formatPrice } from "@/lib/utils";

const SUGGESTIONS = ["Wool Coat", "Cashmere", "Tailoring", "Loafers", "Slip Dress"];

export default function SearchOverlay() {
  const open = useUI((s) => s.searchOpen);
  const setSearch = useUI((s) => s.setSearch);
  const [query, setQuery] = useState("");

  const results = useMemo(() => searchProducts(query), [query]);
  const popular = useMemo(() => getByTag("Bestseller", 3), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSearch(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setSearch]);

  useEffect(() => {
    // Clear the query whenever the overlay is dismissed.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!open) setQuery("");
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[120]"
        >
          <div
            className="absolute inset-0 bg-noir/80 backdrop-blur-xl"
            onClick={() => setSearch(false)}
          />
          <motion.div
            initial={{ y: -40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -40, opacity: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="container-luxe relative z-10 mx-auto max-w-3xl pt-24 md:pt-32"
          >
            <div className="flex items-center gap-4 border-b border-white/15 pb-5">
              <HiMagnifyingGlass className="text-gold" size={26} />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search the house…"
                className="w-full bg-transparent font-display text-2xl text-cream placeholder:text-ash focus:outline-none md:text-4xl"
              />
              <button
                onClick={() => setSearch(false)}
                aria-label="Close search"
                className="text-cream hover:text-gold"
              >
                <HiXMark size={28} />
              </button>
            </div>

            <div className="mt-8 max-h-[55vh] overflow-y-auto">
              {query.length > 0 ? (
                results.length > 0 ? (
                  <ul className="flex flex-col gap-2">
                    {results.map((p) => (
                      <li key={p.id}>
                        <Link
                          href={`/product/${p.slug}`}
                          onClick={() => setSearch(false)}
                          className="group flex items-center gap-4 rounded-xl p-3 transition-colors hover:bg-white/5"
                        >
                          <div className="relative h-16 w-14 shrink-0 overflow-hidden rounded-lg bg-charcoal">
                            <Image
                              src={p.images[0]}
                              alt={p.name}
                              fill
                              sizes="56px"
                              className="object-cover"
                            />
                          </div>
                          <div className="flex-1">
                            <p className="font-display text-base text-cream group-hover:text-gold-soft">
                              {p.name}
                            </p>
                            <p className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
                              {p.category}
                            </p>
                          </div>
                          <span className="font-display text-sm text-cream">
                            {formatPrice(p.price)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="py-8 text-center font-body text-mist">
                    No pieces found for “{query}”.
                  </p>
                )
              ) : (
                <div className="grid gap-10 md:grid-cols-2">
                  <div>
                    <h3 className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
                      Popular searches
                    </h3>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {SUGGESTIONS.map((s) => (
                        <button
                          key={s}
                          onClick={() => setQuery(s)}
                          className="rounded-full border border-white/15 px-4 py-2 font-sans-luxe text-xs text-fog transition-colors hover:border-gold hover:text-gold"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                    <h3 className="mt-8 font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
                      Categories
                    </h3>
                    <ul className="mt-4 flex flex-col gap-2">
                      {CATEGORIES.slice(0, 5).map((c) => (
                        <li key={c}>
                          <Link
                            href={`/shop?category=${c}`}
                            onClick={() => setSearch(false)}
                            className="font-display text-lg text-fog hover:text-cream"
                          >
                            {c}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h3 className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
                      Bestsellers
                    </h3>
                    <ul className="mt-4 flex flex-col gap-3">
                      {popular.map((p) => (
                        <li key={p.id}>
                          <Link
                            href={`/product/${p.slug}`}
                            onClick={() => setSearch(false)}
                            className="group flex items-center gap-3"
                          >
                            <div className="relative h-14 w-12 overflow-hidden rounded-lg bg-charcoal">
                              <Image
                                src={p.images[0]}
                                alt={p.name}
                                fill
                                sizes="48px"
                                className="object-cover"
                              />
                            </div>
                            <span className="font-display text-base text-fog group-hover:text-cream">
                              {p.name}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
