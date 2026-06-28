import type { Metadata } from "next";
import Image from "next/image";
import Section from "@/components/ui/Section";
import SectionHeader from "@/components/ui/SectionHeader";
import TextReveal from "@/components/ui/TextReveal";
import Reveal, { RevealGroup, RevealItem } from "@/components/ui/Reveal";
import Counter from "@/components/ui/Counter";
import BeforeAfter from "@/components/ui/BeforeAfter";
import Button from "@/components/ui/Button";
import { img } from "@/lib/utils";
import { SITE } from "@/lib/constants";

export const metadata: Metadata = {
  title: "The Atelier",
  description:
    "The story of Tareq and Co — a house built on craft, restraint and a refusal of the disposable. Discover our atelier and our commitment to sustainability.",
};

const TIMELINE = [
  { year: "1962", title: "The Beginning", text: "Founded in a small Dhaka atelier with a single tailor and an uncompromising standard." },
  { year: "1984", title: "Crossing Borders", text: "The house opens its first New York salon, introducing quiet luxury to a new continent." },
  { year: "2001", title: "The Cashmere Era", text: "An exclusive partnership with a family mill in Mongolia defines our signature knitwear." },
  { year: "2015", title: "Sustainable Pledge", text: "We commit to fully traceable, mulesing-free wool and vegetable-tanned leather." },
  { year: "2024", title: "The New House", text: "A reimagined house for the modern connoisseur — heritage craft, contemporary form." },
];

const VALUES = [
  { title: "Craft", text: "Every garment is touched by human hands — pattern, cut, and finish." },
  { title: "Restraint", text: "We design less, but better. Nothing superfluous, everything intentional." },
  { title: "Permanence", text: "We build heirlooms, not trends. Pieces meant to outlive seasons." },
];

export default function AboutPage() {
  return (
    <>
      {/* Hero */}
      <Section className="pt-20 md:pt-28">
        <span className="flex items-center gap-3 font-sans-luxe text-[11px] uppercase tracking-luxe text-gold">
          <span className="h-px w-8 bg-gold/60" /> Est. 1962 · Dhaka
        </span>
        <TextReveal
          as="h1"
          text="A House Built on Craft"
          className="mt-5 max-w-4xl font-display text-5xl leading-[1.02] text-cream md:text-8xl"
        />
        <Reveal delay={0.2}>
          <p className="mt-8 max-w-2xl text-pretty font-body text-lg leading-relaxed text-fog">
            {SITE.name} was born from a simple conviction: that clothing should be
            made to last a lifetime, not a season. Six decades on, that belief
            still guides every stitch.
          </p>
        </Reveal>
      </Section>

      {/* Big image */}
      <Section container={false} className="py-0">
        <Reveal className="container-luxe">
          <div className="relative h-[60vh] overflow-hidden rounded-[2.5rem]">
            <Image
              src={img("about-atelier", 1600, 900)}
              alt="Inside the Tareq and Co atelier"
              fill
              sizes="100vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-noir/60 to-transparent" />
          </div>
        </Reveal>
      </Section>

      {/* Stats */}
      <Section>
        <RevealGroup className="grid grid-cols-2 gap-10 md:grid-cols-4" stagger={0.1}>
          {[
            { to: 60, suffix: "+", label: "Years of Craft", decimals: 0 },
            { to: 100, suffix: "%", label: "Natural Fibres", decimals: 0 },
            { to: 24, suffix: "", label: "Master Artisans", decimals: 0 },
            { to: 40, suffix: "", label: "Countries", decimals: 0 },
          ].map((s) => (
            <RevealItem key={s.label} className="text-center">
              <Counter
                to={s.to}
                suffix={s.suffix}
                decimals={s.decimals}
                className="font-display text-5xl text-cream md:text-6xl"
              />
              <p className="mt-2 font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
                {s.label}
              </p>
            </RevealItem>
          ))}
        </RevealGroup>
      </Section>

      {/* Values */}
      <Section>
        <SectionHeader
          eyebrow="Our Philosophy"
          title="Three Principles"
          description="The values woven into every piece we make."
        />
        <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-3">
          {VALUES.map((v, i) => (
            <Reveal key={v.title} delay={i * 0.1}>
              <div className="flex h-full flex-col gap-4 rounded-2xl border border-white/10 glass p-8">
                <span className="font-display text-6xl text-gold/30">
                  0{i + 1}
                </span>
                <h3 className="font-display text-2xl text-cream">{v.title}</h3>
                <p className="text-sm leading-relaxed text-mist">{v.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* Before / After */}
      <Section>
        <SectionHeader
          eyebrow="From Sketch to Atelier"
          title="The Making of a Piece"
          description="Drag to reveal how an initial sketch becomes a finished garment in our atelier."
        />
        <Reveal className="mt-12">
          <BeforeAfter
            before={img("about-sketch", 1200, 900)}
            after={img("about-finished", 1200, 900)}
          />
        </Reveal>
      </Section>

      {/* Timeline */}
      <Section id="sustainability">
        <SectionHeader
          eyebrow="Our Journey"
          title="A Fashion Timeline"
          description="Six decades of considered design and quiet evolution."
        />
        <div className="mt-14 flex flex-col">
          {TIMELINE.map((t, i) => (
            <Reveal key={t.year} delay={i * 0.05}>
              <div className="group grid grid-cols-1 gap-4 border-t border-white/10 py-8 md:grid-cols-[160px_1fr_2fr]">
                <span className="font-display text-4xl text-gold">{t.year}</span>
                <h3 className="font-display text-2xl text-cream">{t.title}</h3>
                <p className="max-w-xl text-sm leading-relaxed text-mist">
                  {t.text}
                </p>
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
            text="Wear something that lasts"
            className="mx-auto justify-center font-display text-4xl text-cream md:text-6xl"
          />
          <div className="mt-10 flex justify-center">
            <Button href="/shop" variant="gold" size="lg">
              Explore the collection
            </Button>
          </div>
        </div>
      </Section>
    </>
  );
}
