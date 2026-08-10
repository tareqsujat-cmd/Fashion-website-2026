import type { Metadata } from "next";
import Image from "next/image";
import Reveal from "@/components/ui/Reveal";
import SectionHeading from "@/components/ui/SectionHeading";
import Button from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Our Story",
  description:
    "The story of Tareq & Co — a Dhaka streetwear label built on heavyweight cotton, bold prints and small drops.",
};

/**
 * The label's own page: part manifesto, part behind-the-scenes. One dark
 * opening statement, a numbered chronicle, a room for the making, and the
 * sustainability section the footer links to.
 */
const CHRONICLE = [
  ["2016", "A few prints we wanted to wear, and couldn't find in Dhaka. So we made them."],
  ["2019", "The first proper drop sells out in a weekend. We start printing heavier."],
  ["2022", "Hoodies, tees, overshirts — the range grows, the runs stay small."],
  ["Today", "One label, one rule: bold prints on heavyweight cotton, shipped across Bangladesh."],
] as const;

export default function AboutPage() {
  return (
    <div className="pt-24 md:pt-28">
      {/* Manifesto */}
      <header className="container-luxe pb-20 pt-16 md:pb-28 md:pt-24">
        <p className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
          Est. 2016 · Dhaka, Bangladesh
        </p>
        <div aria-hidden className="gold-rule mt-5 w-24" />
        <h1 className="mt-7 max-w-4xl font-display text-5xl font-light leading-[1.05] text-cream md:text-7xl">
          Built in Dhaka,
          <em className="font-normal italic text-gold-soft"> worn everywhere.</em>
        </h1>
        <p className="mt-8 max-w-xl text-[15px] leading-relaxed text-mist md:text-base">
          Tareq &amp; Co makes bold graphic pieces on heavyweight cotton, dropped
          in small runs and built to take a beating. That is the whole idea, and
          it hasn&apos;t changed since the first print.
        </p>
      </header>

      {/* Full-bleed plate */}
      <Reveal className="relative">
        <div className="relative aspect-[21/9] min-h-72 overflow-hidden">
          <Image
            src="/lookbook/4.1.avif"
            alt="A piece from the latest drop, shot on location"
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
          eyebrow="The Story"
          title="Eight years, four lines"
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

      {/* The making — the same walnut room as the rest of the house. */}
      <section id="sustainability" className="cv-auto py-24 md:py-36">
        <div className="container-luxe grid items-center gap-16 lg:grid-cols-2 lg:gap-24">
          <Reveal>
            <div className="relative aspect-[4/5] overflow-hidden rounded-3xl border border-cream/8 shadow-luxe">
              <Image
                src="/lookbook/15.1.avif"
                alt="Studio shot of a piece from the latest drop"
                fill
                sizes="(min-width: 1024px) 45vw, 100vw"
                className="object-cover"
              />
            </div>
          </Reveal>
          <div>
            <SectionHeading
              align="left"
              eyebrow="Sustainability"
              title="The best piece is the one you keep wearing"
              lede="No fast-fashion churn here. We print in small runs on heavyweight cotton, so a piece lasts for years — and there is less left over to dump."
            />
            <ul className="mt-10 space-y-5">
              {[
                "Heavyweight cotton that survives the wash, not thins out in a month.",
                "Screen prints built to stay bold — no cracking, no fading.",
                "Small drops, not endless overproduction for a landfill sale.",
                "Made in Bangladesh, close to home.",
              ].map((line, i) => (
                <Reveal key={line} delay={i * 0.06}>
                  <li className="flex gap-4 border-b border-cream/8 pb-5">
                    <span aria-hidden className="font-display text-lg leading-6 text-gold">
                      —
                    </span>
                    <p className="font-display text-lg font-light leading-snug text-pearl">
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
            “Wear it loud. Keep it sharp.”
          </p>
          <div className="mt-10 flex justify-center gap-6">
            <Button href="/shop">Shop the Collection</Button>
            <Button href="/contact" variant="ghost">
              Get in Touch
            </Button>
          </div>
        </Reveal>
      </div>
    </div>
  );
}
