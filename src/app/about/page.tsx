import type { Metadata } from "next";
import Image from "next/image";
import Reveal from "@/components/ui/Reveal";
import SectionHeading from "@/components/ui/SectionHeading";
import Button from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "The House",
  description:
    "The story of Tareq & Co — a single cutting table grown into an international house, still cutting by hand.",
};

/**
 * The house's own page: part manifesto, part workshop tour. One dark opening
 * statement, a numbered chronicle, a linen room for the making, and the
 * sustainability plaque the footer links to.
 */
const CHRONICLE = [
  ["2016", "A single cutting table in Dhaka, and a first coat that took three weeks."],
  ["2019", "The atelier grows to eleven hands. The house refuses its first wholesale offer."],
  ["2022", "New York. A second room, the same rules: natural fibres, small numbers."],
  ["Today", "Two cities, one standard — garments made to be repaired, not replaced."],
] as const;

export default function AboutPage() {
  return (
    <div className="pt-24 md:pt-28">
      {/* Manifesto */}
      <header className="container-luxe pb-20 pt-16 md:pb-28 md:pt-24">
        <p className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
          Est. 2016 · Dhaka — New York
        </p>
        <div aria-hidden className="gold-rule mt-5 w-24" />
        <h1 className="mt-7 max-w-4xl font-display text-5xl font-light leading-[1.05] text-cream md:text-7xl">
          A house built at the
          <em className="font-normal italic text-gold-soft"> cutting table.</em>
        </h1>
        <p className="mt-8 max-w-xl text-[15px] leading-relaxed text-mist md:text-base">
          Tareq &amp; Co makes few things, slowly, from materials that improve
          with a decade of wear. That is the entire strategy, and it has not
          changed since the first coat.
        </p>
      </header>

      {/* Full-bleed plate */}
      <Reveal className="relative">
        <div className="relative aspect-[21/9] min-h-72 overflow-hidden">
          <Image
            src="/lookbook/4.1.avif"
            alt="A garment from the house, photographed on location"
            fill
            sizes="100vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-noir via-transparent to-noir/40" />
        </div>
      </Reveal>

      {/* Chronicle */}
      <section className="cv-auto container-luxe py-24 md:py-36">
        <SectionHeading
          align="left"
          eyebrow="The Chronicle"
          title="Eight years, four sentences"
        />
        <ol className="mt-14 max-w-3xl">
          {CHRONICLE.map(([year, entry], i) => (
            <Reveal key={year} delay={i * 0.08}>
              <li className="grid gap-2 border-b border-cream/8 py-8 sm:grid-cols-[140px_1fr] sm:gap-10 first:border-t">
                <span className="font-display text-2xl font-light text-gold">{year}</span>
                <p className="font-display text-xl font-light leading-relaxed text-pearl">
                  {entry}
                </p>
              </li>
            </Reveal>
          ))}
        </ol>
      </section>

      {/* The making — linen room */}
      <section id="sustainability" className="cv-auto bg-linen py-24 text-sepia md:py-36">
        <div className="container-luxe grid items-center gap-16 lg:grid-cols-2 lg:gap-24">
          <Reveal>
            <div className="relative aspect-[4/5] overflow-hidden rounded-3xl shadow-luxe">
              <Image
                src="/lookbook/15.1.avif"
                alt="Studio photograph of a hand-finished garment"
                fill
                sizes="(min-width: 1024px) 45vw, 100vw"
                className="object-cover"
              />
            </div>
          </Reveal>
          <div>
            <SectionHeading
              align="left"
              tone="light"
              eyebrow="Sustainability"
              title="The most sustainable garment is the one you keep"
              lede="We do not publish a pledge; we publish a repairs counter. Every piece the atelier has ever cut can come home for mending, for as long as it exists."
            />
            <ul className="mt-10 space-y-5">
              {[
                "Natural fibres only — cashmere, lambswool, silk, full-grain leather.",
                "Cut in considered quantities; nothing is made for a landfill sale.",
                "Offcuts return to the floor as linings, bindings and repairs stock.",
                "Lifetime repairs, free of charge, both ateliers.",
              ].map((line, i) => (
                <Reveal key={line} delay={i * 0.06}>
                  <li className="flex gap-4 border-b border-sepia/12 pb-5">
                    <span aria-hidden className="font-display text-lg leading-6 text-oak">
                      —
                    </span>
                    <p className="font-display text-lg font-light leading-snug text-sepia">
                      {line}
                    </p>
                  </li>
                </Reveal>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Close */}
      <div className="container-luxe py-24 text-center md:py-32">
        <Reveal>
          <p className="mx-auto max-w-2xl font-display text-3xl font-light italic leading-snug text-pearl md:text-4xl">
            “Quiet luxury, loud presence.”
          </p>
          <div className="mt-10 flex justify-center gap-6">
            <Button href="/shop">Enter the Collection</Button>
            <Button href="/contact" variant="ghost">
              Visit the Atelier
            </Button>
          </div>
        </Reveal>
      </div>
    </div>
  );
}
