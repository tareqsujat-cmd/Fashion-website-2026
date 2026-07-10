import Link from "next/link";
import Section from "@/components/ui/Section";
import Reveal from "@/components/ui/Reveal";
import TextReveal from "@/components/ui/TextReveal";
import ParallaxImage from "@/components/ui/ParallaxImage";
import Counter from "@/components/ui/Counter";
import { HiArrowLongRight } from "react-icons/hi2";
import { img } from "@/lib/utils";
import { SITE } from "@/lib/constants";

/**
 * Brand Story — an editorial, asymmetric "house manifesto" moment.
 * Distinct composition from every other section: an offset portrait with an
 * overlapping gold-hairline quote card, paired with a magazine text column.
 * Transparent background so the Vanta cloud atmosphere reads through the gutter.
 */
export default function BrandStory() {
  return (
    <Section id="brand-story" className="cv-auto">
      <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
        {/* Offset portrait with overlapping quote card */}
        <div className="relative lg:col-span-5">
          <Reveal direction="left">
            <div className="relative overflow-hidden rounded-[2rem] ring-1 ring-white/10 shadow-luxe">
              <ParallaxImage
                src={img("brand-story", 900, 1150)}
                alt="Inside the Tareq and Co atelier"
                className="relative aspect-[4/5] w-full"
                amount={12}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-noir/50 to-transparent" />
            </div>
          </Reveal>

          {/* Overlapping editorial quote card */}
          <Reveal direction="up" delay={0.15}>
            <figure className="relative z-10 mx-auto -mt-16 w-[86%] rounded-2xl border border-gold/25 glass p-6 md:absolute md:-right-8 md:bottom-10 md:mt-0 md:w-64">
              <blockquote className="font-display text-lg leading-snug text-cream">
                “We design less, but better — pieces meant to outlive the
                season.”
              </blockquote>
              <figcaption className="mt-3 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-gold">
                — The Atelier
              </figcaption>
            </figure>
          </Reveal>
        </div>

        {/* Magazine text column */}
        <div className="lg:col-span-6 lg:col-start-7">
          <Reveal direction="none">
            <span className="flex items-center gap-3 font-sans-luxe text-[11px] uppercase tracking-luxe text-gold">
              <span className="h-px w-8 bg-gold/60" /> The House
            </span>
          </Reveal>

          <TextReveal
            as="h2"
            text="Craft, quietly obsessed over"
            className="mt-5 max-w-2xl font-display leading-[1.03] text-cream text-[clamp(2.4rem,5vw,4.5rem)]"
          />

          <Reveal delay={0.1}>
            <p className="mt-7 max-w-xl text-pretty font-body leading-relaxed text-mist text-[clamp(0.95rem,1.5vw,1.05rem)]">
              {SITE.name} was founded on a single conviction — that clothing
              should be made to last a lifetime, not a season. Every garment is
              cut, finished and considered by hand, from traceable natural fibres
              to solid, enduring hardware.
            </p>
          </Reveal>

          {/* Inline credentials */}
          <Reveal delay={0.2}>
            <div className="mt-10 flex flex-wrap gap-x-12 gap-y-6 border-t border-white/10 pt-8">
              <div>
                <Counter
                  to={1962}
                  className="font-display text-3xl text-cream md:text-4xl"
                />
                <p className="mt-1 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
                  Founded in Dhaka
                </p>
              </div>
              <div>
                <Counter
                  to={24}
                  className="font-display text-3xl text-cream md:text-4xl"
                />
                <p className="mt-1 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
                  Master Artisans
                </p>
              </div>
              <div>
                <Counter
                  to={100}
                  suffix="%"
                  className="font-display text-3xl text-cream md:text-4xl"
                />
                <p className="mt-1 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
                  Natural Fibres
                </p>
              </div>
            </div>
          </Reveal>

          <Reveal direction="none" delay={0.3}>
            <Link
              href="/about"
              data-cursor="Discover"
              className="group mt-10 inline-flex items-center gap-3 font-sans-luxe text-xs uppercase tracking-wide-luxe text-cream"
            >
              <span className="relative">
                Our Atelier Story
                <span className="absolute -bottom-1 left-0 h-px w-full origin-right scale-x-0 bg-gold transition-transform duration-500 group-hover:origin-left group-hover:scale-x-100" />
              </span>
              <HiArrowLongRight className="text-gold transition-transform duration-500 group-hover:translate-x-1" />
            </Link>
          </Reveal>
        </div>
      </div>
    </Section>
  );
}
