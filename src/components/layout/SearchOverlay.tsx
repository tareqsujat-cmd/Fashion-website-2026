"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { HiXMark, HiMagnifyingGlass } from "react-icons/hi2";
import { useUI } from "@/store/useStore";
import { formatPrice } from "@/lib/utils";

const SUGGESTIONS = ["Wool Coat", "Cashmere", "Tailoring", "Loafers", "Slip Dress"];
const CATEGORY_LINKS = [
  "Outerwear",
  "Dresses",
  "Knitwear",
  "Tailoring",
  "Footwear",
];

/**
 * Search fetches from /api/v1/search rather than importing the catalogue.
 *
 * This component is mounted in the root layout — on EVERY page, including the
 * admin. Passing it the catalogue as props would ship the whole catalogue with
 * every page render purely so a search box could exist. Fetching on demand keeps
 * that payload off pages nobody searches from.
 */
interface SearchHit {
  id: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  price: number;
  currency: string;
  image: string;
  inStock: boolean;
}

export default function SearchOverlay() {
  const open = useUI((s) => s.searchOpen);
  const setSearch = useUI((s) => s.setSearch);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchHit[]>([]);
  const [popular, setPopular] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSearch(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setSearch]);

  useEffect(() => {
    if (!open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setQuery("");
      return;
    }
    // Bestsellers, fetched once when the overlay is first opened.
    if (popular.length > 0) return;
    const ac = new AbortController();
    fetch("/api/v1/search", { signal: ac.signal })
      .then((r) => r.json())
      .then((d: { results: SearchHit[] }) => setPopular(d.results.slice(0, 3)))
      .catch(() => {
        /* aborted or offline — the overlay simply shows no bestsellers */
      });
    return () => ac.abort();
  }, [open, popular.length]);

  useEffect(() => {
    if (!open) return;
    const q = query.trim();
    if (q.length === 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setResults([]);
      return;
    }

    // Debounced, and the previous request is aborted — so a slow response for
    // "wo" can never arrive after "wool" and overwrite the newer results.
    const ac = new AbortController();
    setLoading(true);
    const t = setTimeout(() => {
      fetch(`/api/v1/search?q=${encodeURIComponent(q)}`, { signal: ac.signal })
        .then((r) => r.json())
        .then((d: { results: SearchHit[] }) => {
          setResults(d.results);
          setLoading(false);
        })
        .catch(() => {
          /* aborted by the next keystroke — leave `loading` to that request */
        });
    }, 180);

    return () => {
      clearTimeout(t);
      ac.abort();
    };
  }, [query, open]);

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
                aria-label="Search products"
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

            <div className="mt-8 max-h-[55vh] overflow-y-auto" aria-live="polite">
              {query.trim().length > 0 ? (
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
                            {p.image && (
                              <Image
                                src={p.image}
                                alt={p.name}
                                fill
                                sizes="56px"
                                className="object-cover"
                              />
                            )}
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
                            {formatPrice(p.price, p.currency)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="py-8 text-center font-body text-mist">
                    {loading ? "Searching…" : `No pieces found for “${query}”.`}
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
                      {CATEGORY_LINKS.map((c) => (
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
                              {p.image && (
                                <Image
                                  src={p.image}
                                  alt={p.name}
                                  fill
                                  sizes="48px"
                                  className="object-cover"
                                />
                              )}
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
