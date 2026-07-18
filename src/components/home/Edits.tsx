import Link from "next/link";
import Image from "next/image";
import Reveal from "@/components/ui/Reveal";
import SectionHeading from "@/components/ui/SectionHeading";
import SceneMarker from "@/components/atmosphere/SceneMarker";
import { cn } from "@/lib/utils";

/**
 * The Edits: three curated doorways into the collection, composed like a
 * magazine spread — one tall plate, one deep plate, one wide plate, on an
 * asymmetric 12-column grid. Each is a photograph first and a link second.
 */
const EDITS = [
  {
    n: "01",
    title: "The New Arrivals",
    note: "This season's first hangings — fresh from the atelier floor.",
    href: "/shop?tag=New",
    image: "/lookbook/7.1.avif",
    span: "lg:col-span-5 lg:row-span-2",
    aspect: "aspect-[3/4] lg:aspect-auto lg:h-full",
  },
  {
    n: "02",
    title: "The Noir Edit",
    note: "A study in midnight tailoring.",
    href: "/shop?collection=noir-edit",
    image: "/lookbook/8.1.avif",
    span: "lg:col-span-7",
    aspect: "aspect-[16/10]",
  },
  {
    n: "03",
    title: "The Bestsellers",
    note: "The pieces the house is known for.",
    href: "/shop?tag=Bestseller",
    image: "/lookbook/13.1.avif",
    span: "lg:col-span-7",
    aspect: "aspect-[16/10]",
  },
] as const;

export default function Edits() {
  return (
    /* Sits in normal flow right after the hero's runway: while the film
       curtain dissolves, this section rises behind it and arrives at the
       top of the viewport the moment the film is gone. */
    <section className="cv-auto container-luxe relative py-28 md:py-40">
      <SceneMarker scene="boutique" />
      <SectionHeading
        eyebrow="The Collections"
        title="Three doors into the wardrobe"
        lede="Curated edits, composed the way a private showroom hangs its rails — by mood, not by merchandise."
      />

      <div className="mt-16 grid gap-6 md:mt-24 lg:grid-cols-12 lg:grid-rows-2 lg:gap-8">
        {EDITS.map((edit, i) => (
          <Reveal key={edit.n} delay={i * 0.12} className={cn(edit.span)}>
            <Link
              href={edit.href}
              data-cursor="view"
              className="group relative block h-full overflow-hidden rounded-3xl bg-charcoal shadow-card"
            >
              <div className={cn("relative", edit.aspect)}>
                <Image
                  src={edit.image}
                  alt={edit.title}
                  fill
                  sizes="(min-width: 1024px) 50vw, 100vw"
                  className="object-cover transition-transform duration-1000 [transition-timing-function:var(--ease-luxe)] group-hover:scale-[1.06]"
                />
              </div>

              <div className="absolute inset-0 bg-gradient-to-t from-scrim/85 via-scrim/15 to-transparent" />

              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-6 p-8 md:p-10">
                <div>
                  <p className="font-sans-luxe text-[10px] tracking-luxe text-gold-soft">
                    {edit.n}
                  </p>
                  <h3 className="mt-3 font-display text-3xl font-light text-ivory md:text-4xl">
                    {edit.title}
                  </h3>
                  <p className="mt-2 max-w-xs text-[13px] leading-relaxed text-fog opacity-0 transition-all duration-700 [transition-timing-function:var(--ease-luxe)] group-hover:opacity-100">
                    {edit.note}
                  </p>
                </div>
                <span
                  aria-hidden
                  className="mb-1 hidden shrink-0 items-center gap-2 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-gold-soft transition-transform duration-700 [transition-timing-function:var(--ease-luxe)] group-hover:translate-x-1.5 md:flex"
                >
                  Discover →
                </span>
              </div>
            </Link>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
