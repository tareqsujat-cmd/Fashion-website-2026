import type { ReactNode } from "react";
import type { Product } from "@/lib/types";
import SectionHeading from "@/components/ui/SectionHeading";
import Reveal from "@/components/ui/Reveal";
import Button from "@/components/ui/Button";
import ProductCard from "@/components/product/ProductCard";
import SceneMarker from "@/components/atmosphere/SceneMarker";

/**
 * A rail of pieces — the house's one way of hanging a row of product.
 *
 * On phones it is a snap-scrolling rail that bleeds to the screen edge and
 * lets the next card peek: the "there is more →" cue that invites a thumb.
 * From md up it settles into a strict four-column gallery. Real prices ride
 * every card, because a shop window without prices is a museum.
 *
 * Renders nothing when handed an empty list — an empty rail is worse than
 * no rail.
 */
export default function ProductRail({
  eyebrow,
  title,
  lede,
  products,
  ctaHref,
  ctaLabel,
}: {
  eyebrow: string;
  title: string;
  lede?: string;
  products: Product[];
  ctaHref: string;
  ctaLabel: ReactNode;
}) {
  if (products.length === 0) return null;

  return (
    <section className="cv-auto container-luxe relative py-28 md:py-40">
      <SceneMarker scene="boutique" />
      <SectionHeading
        align="left"
        eyebrow={eyebrow}
        title={title}
        {...(lede ? { lede } : {})}
        className="max-w-2xl"
      />

      {/* Rail on phones (bleeds full-width via -mx-6, matching container-luxe's
          1.5rem gutter); a four-up gallery from md. */}
      <div className="-mx-6 mt-14 flex snap-x snap-mandatory gap-5 overflow-x-auto px-6 pb-2 [scrollbar-width:none] md:mx-0 md:mt-16 md:grid md:grid-cols-4 md:gap-8 md:overflow-visible md:px-0 md:pb-0 [&::-webkit-scrollbar]:hidden">
        {products.map((p, i) => (
          <Reveal
            key={p.id}
            delay={0.06 + (i % 4) * 0.06}
            className="w-[72%] shrink-0 snap-start sm:w-[46%] md:w-auto md:shrink"
          >
            <ProductCard product={p} />
          </Reveal>
        ))}
      </div>

      <Reveal className="mt-14 text-center md:mt-16">
        <Button href={ctaHref} variant="outline">
          {ctaLabel}
        </Button>
      </Reveal>
    </section>
  );
}
