import Image from "next/image";
import Reveal from "@/components/ui/Reveal";
import Parallax from "@/components/ui/Parallax";
import Button from "@/components/ui/Button";
import SceneMarker from "@/components/atmosphere/SceneMarker";

/**
 * The brand story: the atelier room. Same walnut wall as the rest of the
 * house (the light rooms were retired on request — one theme throughout),
 * two offset photographs hung like framed prints, and a material list that
 * reads like a plaque in a workshop, not a feature grid.
 */
const CRAFT = [
  ["Natural fibres", "Cashmere, lambswool, silk and full-grain leather — nothing that pretends."],
  ["Hand finishing", "Seams pressed and edges bound by hand in small ateliers."],
  ["Considered quantities", "Cut in small numbers; when a piece is gone, it is gone."],
  ["Kept for life", "Repairs for as long as you own the garment. Bring it home."],
] as const;

export default function Story() {
  return (
    <section className="cv-auto relative py-28 md:py-40">
      <SceneMarker scene="atelier" />
      <div className="container-luxe grid items-center gap-16 lg:grid-cols-2 lg:gap-24">
        {/* Hung photographs */}
        {/* Two plates at different depths: the small one drifts further,
            so the wall reads as physically layered while scrolling. */}
        <div className="relative mx-auto w-full max-w-xl">
          <Reveal>
            <Parallax range={30}>
              <div className="relative aspect-[4/5] w-4/5 overflow-hidden rounded-2xl shadow-luxe">
                <Image
                  src="/lookbook/12.1.avif"
                  alt="A garment from the atelier, photographed in studio light"
                  fill
                  sizes="(min-width: 1024px) 40vw, 80vw"
                  className="object-cover"
                />
              </div>
            </Parallax>
          </Reveal>
          <Reveal delay={0.15} className="absolute -bottom-12 right-0 w-1/2">
            <Parallax range={64}>
              {/* The frame is dark mahogany now — a wooden frame on a
                  walnut wall, not a linen mat. */}
              <div className="relative aspect-[3/4] overflow-hidden rounded-2xl border-8 border-ink shadow-luxe">
                <Image
                  src="/lookbook/16.1.avif"
                  alt="Detail of hand-finished garment construction"
                  fill
                  sizes="25vw"
                  className="object-cover"
                />
              </div>
            </Parallax>
          </Reveal>
        </div>

        {/* The plaque */}
        <div className="pt-10 lg:pt-0">
          <Reveal>
            <p className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
              The House
            </p>
            <div aria-hidden className="gold-rule mt-5 w-24" />
            <h2 className="mt-7 font-display text-4xl font-light leading-[1.08] text-cream md:text-5xl lg:text-6xl">
              Cut by hand.
              <br />
              Kept for <em className="italic text-gold-soft">generations.</em>
            </h2>
            <p className="mt-7 max-w-lg text-[15px] leading-relaxed text-mist md:text-base">
              Tareq &amp; Co began as a single cutting table and a conviction:
              that a garment should outlive its season. Every piece is still
              made that way — slowly, in natural fibres, by hands that sign
              their work.
            </p>
          </Reveal>

          <dl className="mt-12 space-y-0 divide-y divide-cream/8 border-y border-cream/8">
            {CRAFT.map(([term, def], i) => (
              <Reveal key={term} delay={0.08 + i * 0.06}>
                <div className="grid gap-1 py-5 sm:grid-cols-[180px_1fr] sm:gap-6">
                  <dt className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-gold sm:pt-1">
                    {term}
                  </dt>
                  <dd className="font-display text-lg font-light leading-snug text-pearl">
                    {def}
                  </dd>
                </div>
              </Reveal>
            ))}
          </dl>

          <Reveal delay={0.3} className="mt-12">
            <Button href="/about" variant="outline">
              Inside the Atelier
            </Button>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
