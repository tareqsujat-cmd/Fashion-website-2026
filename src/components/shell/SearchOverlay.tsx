"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { PiMagnifyingGlassLight, PiXLight } from "react-icons/pi";
import { useUI } from "@/store/useStore";
import { formatPrice } from "@/lib/utils";
import { pageLenis } from "@/lib/lenis";
import { useFocusTrap } from "@/hooks/useFocusTrap";

interface SearchHit {
  id: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  price: number;
  image: string;
  inStock: boolean;
}

const ease = [0.16, 1, 0.3, 1] as const;

/**
 * Search, as the house would do it: a full-screen walnut-frost room with a
 * single serif question and an answering wall of small plates. Results come
 * from /api/v1/search (debounced 250ms); an empty query shows the house's
 * own suggestions rather than an empty void. Escape closes, focus is
 * trapped, scroll is stopped — the standard modal discipline.
 */
export default function SearchOverlay() {
  const open = useUI((s) => s.searchOpen);
  const setSearch = useUI((s) => s.setSearch);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [total, setTotal] = useState(0);
  const [busy, setBusy] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  useFocusTrap(panelRef, open);

  useEffect(() => {
    if (!open) return;
    document.documentElement.style.overflow = "hidden";
    pageLenis()?.stop();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSearch(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.style.overflow = "";
      pageLenis()?.start();
      window.removeEventListener("keydown", onKey);
    };
  }, [open, setSearch]);

  // Debounced fetch; stale responses are dropped by the abort. setBusy
  // lives inside the timeout so the effect body itself sets no state.
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const t = window.setTimeout(async () => {
      setBusy(true);
      try {
        const res = await fetch(`/api/v1/search?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        const data = (await res.json()) as { results: SearchHit[]; total: number };
        setHits(data.results);
        setTotal(data.total);
      } catch {
        /* aborted or offline — keep whatever is shown */
      } finally {
        setBusy(false);
      }
    }, 250);
    return () => {
      controller.abort();
      window.clearTimeout(t);
    };
  }, [q, open]);

  const close = () => setSearch(false);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label="Search the collection"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45, ease }}
          className="frost grain fixed inset-0 z-[170] flex flex-col overflow-y-auto"
        >
          <div className="container-luxe flex h-20 items-center justify-between md:h-24">
            <span className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
              Search the House
            </span>
            <button
              type="button"
              onClick={close}
              aria-label="Close search"
              className="rounded-full p-2.5 text-fog transition-colors hover:text-gold-soft"
            >
              <PiXLight className="h-7 w-7" />
            </button>
          </div>

          <div className="container-luxe pb-safe flex-1 pb-16">
            <motion.div
              initial={{ opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.1, ease }}
              className="mx-auto max-w-3xl"
            >
              <label className="flex items-center gap-5 border-b border-cream/15 pb-5 focus-within:border-gold/50">
                <PiMagnifyingGlassLight aria-hidden className="h-7 w-7 shrink-0 text-gold" />
                <input
                  autoFocus
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="What are you looking for?"
                  aria-label="Search the collection"
                  className="w-full bg-transparent font-display text-3xl font-light text-cream placeholder:text-ash/60 focus:outline-none md:text-4xl"
                />
              </label>

              <p className="mt-5 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash" aria-live="polite">
                {busy
                  ? "Consulting the rails…"
                  : q
                    ? total === 0
                      ? "Nothing by that name hangs here"
                      : `${total} piece${total > 1 ? "s" : ""} found`
                    : "The house suggests"}
              </p>
            </motion.div>

            {hits.length > 0 && (
              <div className="mx-auto mt-10 grid max-w-5xl gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
                {hits.map((h, i) => (
                  <motion.div
                    key={h.id}
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.55, delay: 0.05 + (i % 6) * 0.05, ease }}
                  >
                    <Link
                      href={`/product/${h.slug}`}
                      onClick={close}
                      className="group flex items-center gap-5 rounded-2xl border border-cream/8 p-4 transition-colors duration-300 hover:border-gold/30"
                    >
                      <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-charcoal">
                        {h.image && (
                          <Image
                            src={h.image}
                            alt=""
                            fill
                            sizes="80px"
                            className="object-cover transition-transform duration-700 [transition-timing-function:var(--ease-luxe)] group-hover:scale-105"
                          />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-sans-luxe text-[9px] uppercase tracking-luxe text-gold">
                          {h.category}
                        </p>
                        <p className="mt-1 truncate font-display text-lg font-light text-cream transition-colors group-hover:text-gold-soft">
                          {h.name}
                        </p>
                        <p className="mt-1 font-sans-luxe text-sm text-pearl">
                          {formatPrice(h.price)}
                          {!h.inStock && (
                            <span className="ml-2 text-[10px] uppercase tracking-wide-luxe text-ash">
                              Sold out
                            </span>
                          )}
                        </p>
                      </div>
                    </Link>
                  </motion.div>
                ))}
              </div>
            )}

            {q && !busy && hits.length === 0 && (
              <div className="mx-auto mt-16 max-w-md text-center">
                <p className="font-display text-2xl font-light italic text-mist">
                  Perhaps the collection knows it by another name.
                </p>
                <Link
                  href="/shop"
                  onClick={close}
                  className="mt-6 inline-block font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-gold transition-colors hover:text-gold-soft"
                >
                  Browse everything →
                </Link>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
