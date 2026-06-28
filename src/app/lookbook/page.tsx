import type { Metadata } from "next";
import Image from "next/image";
import Section from "@/components/ui/Section";
import TextReveal from "@/components/ui/TextReveal";
import Reveal from "@/components/ui/Reveal";
import Button from "@/components/ui/Button";
import ParallaxImage from "@/components/ui/ParallaxImage";
import { img } from "@/lib/utils";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "The Lookbook — Autumn / Winter",
  description:
    "The Tareq and Co Autumn/Winter lookbook — an editorial study in monochrome tailoring, cashmere layers and quiet luxury.",
};

const LOOKS = [
  { id: "01", name: "Nocturne", text: "Obsidian wool tailoring for after dark.", seed: "lb-1", tall: true },
  { id: "02", name: "Atelier Light", text: "Winter whites in featherweight cashmere.", seed: "lb-2", tall: false },
  { id: "03", name: "Boulevard", text: "City outerwear in camel and charcoal.", seed: "lb-3", tall: false },
  { id: "04", name: "Maison Rouge", text: "A statement of bordeaux and brass.", seed: "lb-4", tall: true },
  { id: "05", name: "Horizon", text: "Relaxed silhouettes for slow mornings.", seed: "lb-5", tall: false },
  { id: "06", name: "Eclipse", text: "Sculptural coats that command a room.", seed: "lb-6", tall: false },
];

export default function LookbookPage() {
  return (
    <>
      {/* Hero */}
      <section className="relative flex min-h-[80vh] items-end overflow-hidden">
        <ParallaxImage
          src={img("lb-hero", 1600, 1100)}
          alt="Autumn Winter campaign"
          className="absolute inset-0"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-noir via-noir/30 to-noir/40" />
        <div className="container-luxe relative z-10 pb-16">
          <span className="font-sans-luxe text-[11px] uppercase tracking-luxe text-gold">
            Autumn / Winter — The Lookbook
          </span>
          <TextReveal
            as="h1"
            text="A Study in Shadow & Light"
            className="mt-4 max-w-4xl font-display text-5xl leading-[1.02] text-cream md:text-8xl"
          />
        </div>
      </section>

      <Section>
        <Reveal>
          <p className="mx-auto max-w-2xl text-center text-pretty font-body text-lg leading-relaxed text-fog">
            Six moods, one philosophy. The Autumn/Winter collection explores the
            tension between structure and softness — sculptural outerwear, fluid
            knitwear, and the quiet confidence of monochrome.
          </p>
        </Reveal>
      </Section>

      {/* Editorial grid */}
      <Section className="pt-0">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
          {LOOKS.map((look, i) => (
            <Reveal
              key={look.id}
              direction={i % 2 === 0 ? "left" : "right"}
              className={cn(look.tall && "md:row-span-2")}
            >
              <div className="group relative overflow-hidden rounded-3xl">
                <div
                  className={cn(
                    "relative w-full",
                    look.tall ? "aspect-[3/4] md:h-full" : "aspect-[4/5]",
                  )}
                >
                  <Image
                    src={img(look.seed, 900, look.tall ? 1300 : 1000)}
                    alt={look.name}
                    fill
                    sizes="(max-width:768px) 100vw, 50vw"
                    className="object-cover transition-transform duration-[1.2s] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-noir/80 via-transparent to-transparent" />
                </div>
                <div className="absolute bottom-6 left-6 right-6 flex items-end justify-between">
                  <div>
                    <span className="font-sans-luxe text-xs text-gold">
                      Look {look.id}
                    </span>
                    <h3 className="font-display text-3xl text-cream md:text-4xl">
                      {look.name}
                    </h3>
                    <p className="mt-1 max-w-xs text-sm text-fog">{look.text}</p>
                  </div>
                  <span className="hidden h-11 w-11 shrink-0 place-items-center rounded-full border border-cream/40 text-cream transition-colors group-hover:bg-cream group-hover:text-noir sm:grid">
                    →
                  </span>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* CTA */}
      <Section>
        <div className="rounded-[2.5rem] border border-gold/20 bg-gradient-to-br from-charcoal/70 to-noir px-6 py-20 text-center">
          <TextReveal
            as="h2"
            text="Shop the collection"
            className="mx-auto justify-center font-display text-4xl text-cream md:text-6xl"
          />
          <p className="mx-auto mt-4 max-w-md text-sm text-mist">
            Bring the campaign home. Every look is available to shop now.
          </p>
          <div className="mt-10 flex justify-center">
            <Button href="/shop?tag=New" variant="gold" size="lg">
              Shop new in
            </Button>
          </div>
        </div>
      </Section>
    </>
  );
}
