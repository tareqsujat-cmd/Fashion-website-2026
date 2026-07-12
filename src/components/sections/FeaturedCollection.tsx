import Image from "next/image";
import Link from "next/link";
import type { Product } from "@/lib/types";
import Section from "@/components/ui/Section";
import SectionHeader from "@/components/ui/SectionHeader";
import Reveal from "@/components/ui/Reveal";
import ProductCard from "@/components/ui/ProductCard";
import { img, cn } from "@/lib/utils";

/**
 * Featured Collection — an editorial magazine spread.
 * A tall, sticky campaign panel anchors the left column while the featured
 * pieces run down the right in an asymmetric, staggered rhythm with editorial
 * index numbering — deliberately not a uniform grid. Every card keeps its full
 * interaction set (hover image swap, quick view, wishlist, add to bag).
 */
/** Data arrives as a prop from the homepage — see the note in BestSellers. */
export default function FeaturedCollection({ featured }: { featured: Product[] }) {

  return (
    <Section id="featured">
      <SectionHeader
        eyebrow="The Edit — N°01"
        title="Featured Collection"
        description="A curated selection of the season's most coveted pieces — defined by restraint, elevated by craft."
        cta={{ label: "Shop all", href: "/shop?tag=Bestseller" }}
      />

      <div className="mt-16 grid grid-cols-1 gap-x-10 gap-y-16 lg:grid-cols-12">
        {/* Sticky editorial campaign panel */}
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-28">
            <Reveal direction="left">
              <Link
                href="/shop?collection=noir-edit"
                data-cursor="Explore"
                className="group relative block aspect-[4/5] overflow-hidden rounded-[2rem] ring-1 ring-white/10 shadow-luxe"
              >
                <Image
                  src={img("featured-editorial", 900, 1150)}
                  alt="The Noir Edit campaign"
                  fill
                  sizes="(max-width:1024px) 100vw, 40vw"
                  className="object-cover transition-transform duration-[1.4s] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.08]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-noir via-noir/25 to-transparent" />

                {/* Editorial index mark */}
                <span className="absolute left-7 top-7 font-display text-5xl text-cream/25">
                  01
                </span>

                <div className="absolute inset-x-7 bottom-8">
                  <span className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
                    The Collection
                  </span>
                  <h3 className="mt-2 font-display text-4xl leading-[1.05] text-cream md:text-5xl">
                    The Noir Edit
                  </h3>
                  <p className="mt-3 max-w-xs text-pretty text-sm leading-relaxed text-fog">
                    A monochrome study in tailoring and texture — the pieces the
                    house returns to, season after season.
                  </p>
                  <span className="mt-5 inline-flex items-center gap-2 font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-cream">
                    Discover the edit
                    <span className="h-px w-8 bg-gold transition-all duration-500 group-hover:w-14" />
                  </span>
                </div>
              </Link>
            </Reveal>
          </div>
        </div>

        {/* Staggered editorial product column */}
        <div className="lg:col-span-7">
          <div className="grid grid-cols-1 gap-x-8 gap-y-14 sm:grid-cols-2">
            {featured.map((p, i) => (
              <div
                key={p.id}
                className={cn(
                  // Alternating vertical offset creates the magazine rhythm.
                  "flex flex-col",
                  i % 2 === 1 && "sm:mt-20",
                )}
              >
                <div className="mb-4 flex items-center gap-3">
                  <span className="font-display text-lg text-gold/70">
                    {`N°0${i + 1}`}
                  </span>
                  <span className="h-px flex-1 bg-white/10" />
                </div>
                <ProductCard product={p} index={i} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </Section>
  );
}
