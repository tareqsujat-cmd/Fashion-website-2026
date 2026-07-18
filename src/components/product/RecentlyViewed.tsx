"use client";

import { useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRecentlyViewed, type RecentItem } from "@/store/useStore";
import { useMounted } from "@/hooks/useMounted";
import { formatPrice } from "@/lib/utils";
import Reveal from "@/components/ui/Reveal";

/**
 * "Recently considered" — the pieces a visitor lingered over, rendered
 * straight from the persisted snapshot store (no server round-trip). The
 * current garment records itself on mount and is excluded from its own
 * rail. Renders nothing on a first visit; absence is quieter than an
 * empty shelf.
 */
export default function RecentlyViewed({ current }: { current: RecentItem }) {
  const mounted = useMounted();
  const items = useRecentlyViewed((s) => s.items);
  const push = useRecentlyViewed((s) => s.push);

  useEffect(() => {
    push(current);
    // The snapshot identifies by id; re-pushing on rerender is idempotent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current.id]);

  const shown = mounted ? items.filter((i) => i.id !== current.id).slice(0, 4) : [];
  if (shown.length === 0) return null;

  return (
    <section aria-label="Recently considered" className="container-luxe pb-24 md:pb-32">
      <Reveal>
        <p className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
          Recently Considered
        </p>
        <div aria-hidden className="gold-rule mt-4 w-16" />
      </Reveal>
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {shown.map((item, i) => (
          <Reveal key={item.id} delay={i * 0.06}>
            <Link
              href={`/product/${item.slug}`}
              className="group flex items-center gap-4 rounded-2xl border border-cream/8 p-4 transition-colors duration-300 hover:border-gold/30"
            >
              <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-xl bg-charcoal">
                {item.image && (
                  <Image
                    src={item.image}
                    alt=""
                    fill
                    sizes="64px"
                    className="object-cover transition-transform duration-700 [transition-timing-function:var(--ease-luxe)] group-hover:scale-105"
                  />
                )}
              </div>
              <div className="min-w-0">
                <p className="font-sans-luxe text-[8px] uppercase tracking-luxe text-gold">
                  {item.category}
                </p>
                <p className="mt-1 truncate font-display text-[16px] font-light text-cream transition-colors group-hover:text-gold-soft">
                  {item.name}
                </p>
                <p className="mt-0.5 font-sans-luxe text-[13px] text-pearl">
                  {formatPrice(item.price)}
                </p>
              </div>
            </Link>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
