import Image from "next/image";
import Link from "next/link";
import Section from "@/components/ui/Section";
import SectionHeader from "@/components/ui/SectionHeader";
import { RevealGroup, RevealItem } from "@/components/ui/Reveal";
import { CATEGORY_CARDS } from "@/lib/products";
import { img } from "@/lib/utils";
import { cn } from "@/lib/utils";

/** Asymmetric editorial category grid with hover zoom + reveal. */
export default function Categories() {
  return (
    <Section id="categories" className="cv-auto">
      <SectionHeader
        eyebrow="Browse the House"
        title="Luxury Categories"
        description="From sculptural outerwear to hand-lasted footwear — explore the house by discipline."
      />

      <RevealGroup
        className="mt-14 grid grid-cols-2 gap-4 md:grid-cols-4 md:grid-rows-2 lg:gap-5"
        stagger={0.08}
      >
        {CATEGORY_CARDS.map((c, i) => (
          <RevealItem
            key={c.category}
            className={cn(
              i === 0 && "col-span-2 row-span-2",
              i === 3 && "md:col-span-2",
            )}
          >
            <Link
              href={`/shop?category=${c.category}`}
              data-cursor="Shop"
              className={cn(
                "group relative block overflow-hidden rounded-2xl",
                i === 0 ? "aspect-square md:h-full" : "aspect-[4/5] md:aspect-auto md:h-full",
              )}
            >
              <Image
                src={img(c.seed, 800, 800)}
                alt={c.label}
                fill
                sizes="(max-width:768px) 50vw, 25vw"
                className="object-cover transition-transform duration-[1.1s] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-noir/90 via-noir/20 to-transparent transition-opacity duration-500 group-hover:from-noir" />
              <div className="absolute inset-x-5 bottom-5 flex items-end justify-between">
                <div>
                  <h3 className="font-display text-2xl text-cream md:text-3xl">
                    {c.label}
                  </h3>
                  <p className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-gold">
                    {c.count} pieces
                  </p>
                </div>
                <span className="grid h-10 w-10 translate-y-2 place-items-center rounded-full border border-cream/40 text-cream opacity-0 transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100">
                  →
                </span>
              </div>
            </Link>
          </RevealItem>
        ))}
      </RevealGroup>
    </Section>
  );
}
