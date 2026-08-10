import Link from "next/link";
import Image from "next/image";
import type { Category } from "@/lib/types";
import Reveal from "@/components/ui/Reveal";
import SectionHeading from "@/components/ui/SectionHeading";
import SceneMarker from "@/components/atmosphere/SceneMarker";

/**
 * The departments: the first thing uncovered as the hero film dissolves.
 * Its job is to answer "what does this house sell?" in the first breath —
 * so each tile wears a real garment of its category (the representative
 * product's own photograph), not a mood plate. A photograph first, a
 * doorway into /shop second. Renders nothing if the catalogue is empty.
 */
export interface CategoryTile {
  name: Category;
  href: string;
  image: string;
  count: number;
}

export default function Categories({ tiles }: { tiles: CategoryTile[] }) {
  if (tiles.length === 0) return null;

  return (
    <section className="cv-auto container-luxe relative py-28 md:py-40">
      <SceneMarker scene="boutique" />
      <SectionHeading
        eyebrow="The Wardrobe"
        title="Shop by category"
        lede="Everything we make, sorted by what you came for — hoodies, tees, shirts and more."
      />

      <div className="mt-16 grid grid-cols-2 gap-4 md:mt-24 md:grid-cols-3 md:gap-6 lg:grid-cols-4">
        {tiles.map((t, i) => (
          <Reveal key={t.name} delay={(i % 4) * 0.06}>
            <Link
              href={t.href}
              data-cursor="view"
              className="group relative block overflow-hidden rounded-2xl bg-charcoal shadow-card"
            >
              <div className="relative aspect-[4/5]">
                <Image
                  src={t.image}
                  alt={t.name}
                  fill
                  sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"
                  className="object-cover transition-transform duration-1000 [transition-timing-function:var(--ease-luxe)] group-hover:scale-[1.06]"
                />
              </div>

              <div className="absolute inset-0 bg-gradient-to-t from-scrim/85 via-scrim/10 to-transparent" />

              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-5 md:p-6">
                <div>
                  <h3 className="font-display text-xl font-light text-ivory md:text-2xl">
                    {t.name}
                  </h3>
                  <p className="mt-1 font-sans-luxe text-[9px] uppercase tracking-wide-luxe text-gold-soft">
                    {t.count} {t.count === 1 ? "piece" : "pieces"}
                  </p>
                </div>
                <span
                  aria-hidden
                  className="mb-1 hidden shrink-0 font-sans-luxe text-[11px] text-gold-soft transition-transform duration-700 [transition-timing-function:var(--ease-luxe)] group-hover:translate-x-1 md:block"
                >
                  →
                </span>
              </div>
            </Link>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
