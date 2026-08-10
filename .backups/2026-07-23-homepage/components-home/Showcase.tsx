import Image from "next/image";
import Link from "next/link";
import type { Product } from "@/lib/types";
import { formatPrice } from "@/lib/utils";
import SectionHeading from "@/components/ui/SectionHeading";
import Reveal from "@/components/ui/Reveal";
import Button from "@/components/ui/Button";
import ProductCard from "@/components/product/ProductCard";
import SceneMarker from "@/components/atmosphere/SceneMarker";

/**
 * The season's selections, hung with editorial rhythm rather than as a
 * contact sheet: the lead piece takes a full magazine spread — photograph
 * on one page, a plaque of copy on the other — and the remaining four
 * keep a strict gallery row beneath. Renders nothing when the catalogue
 * is empty; an empty wall is worse than no wall.
 */
export default function Showcase({ products }: { products: Product[] }) {
  if (products.length === 0) return null;
  const [lead, ...rest] = products;

  return (
    <section className="cv-auto container-luxe relative py-28 md:py-40">
      <SceneMarker scene="boutique" />
      <SectionHeading
        align="left"
        eyebrow="The Selection"
        title="Pieces of the season"
        lede="A short list, deliberately. Each piece here earned its hook."
        className="max-w-2xl"
      />

      {/* The spread: the season's lead piece */}
      {lead && (
        <Reveal className="mt-16 md:mt-24">
          <Link
            href={`/product/${lead.slug}`}
            data-cursor="view"
            className="group grid overflow-hidden rounded-3xl border border-cream/8 bg-charcoal/40 lg:grid-cols-12"
          >
            <div className="relative aspect-[4/3] overflow-hidden lg:col-span-7 lg:aspect-auto lg:min-h-[540px]">
              {lead.images[0] && (
                <Image
                  src={lead.images[0]}
                  alt={lead.name}
                  fill
                  sizes="(min-width: 1024px) 58vw, 100vw"
                  className="object-cover transition-transform duration-1000 [transition-timing-function:var(--ease-luxe)] group-hover:scale-[1.04]"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-scrim/20" />
            </div>

            <div className="flex flex-col justify-center p-9 lg:col-span-5 lg:p-14">
              <p className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
                The Piece of the Season
              </p>
              <div aria-hidden className="gold-rule mt-5 w-16" />
              <h3 className="mt-6 font-display text-3xl font-light leading-tight text-cream transition-colors duration-300 group-hover:text-gold-soft md:text-4xl">
                {lead.name}
              </h3>
              <p className="mt-4 max-w-md text-[14px] leading-relaxed text-mist [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:3] overflow-hidden">
                {lead.description}
              </p>
              <p className="mt-6 font-display text-2xl font-light text-pearl">
                {formatPrice(lead.price)}
              </p>
              <span className="mt-8 inline-flex items-center gap-3 font-sans-luxe text-[11px] uppercase tracking-[0.25em] text-mist transition-colors duration-500 group-hover:text-gold-soft">
                View the piece
                <span
                  aria-hidden
                  className="inline-block transition-transform duration-500 [transition-timing-function:var(--ease-luxe)] group-hover:translate-x-1.5"
                >
                  →
                </span>
              </span>
            </div>
          </Link>
        </Reveal>
      )}

      {/* The gallery row */}
      <div className="mt-14 grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-4">
        {rest.slice(0, 4).map((p, i) => (
          <Reveal key={p.id} delay={0.06 + i * 0.06}>
            <ProductCard product={p} />
          </Reveal>
        ))}
      </div>

      <Reveal className="mt-16 text-center md:mt-20">
        <Button href="/shop" variant="outline">
          View the Full Collection
        </Button>
      </Reveal>
    </section>
  );
}
