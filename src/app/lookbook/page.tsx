import type { Metadata } from "next";
import Image from "next/image";
import Reveal from "@/components/ui/Reveal";
import SectionHeading from "@/components/ui/SectionHeading";
import Button from "@/components/ui/Button";
import { nightwear, streetwear, studio, shot } from "@/lib/lookbook";

export const metadata: Metadata = {
  title: "The Lookbook",
  description:
    "The season's photography from Tareq & Co — shot on location and in studio, printed as it left the darkroom.",
};

/**
 * The lookbook, in two acts — because the shoot has two halves and they are
 * lit nothing alike. The location work is dark and environmental: it gets
 * full-width plates on walnut. The studio work is bright and high-key: it
 * gets a clean gallery grid on linen. Treating both the same is how a
 * lookbook turns into a contact sheet.
 */
export default function LookbookPage() {
  const act1 = [...streetwear, ...nightwear];

  return (
    <div className="pt-24 md:pt-28">
      {/* Opening */}
      <header className="container-luxe pb-10 pt-16 md:pt-24">
        <p className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
          Autumn — Winter
        </p>
        <div aria-hidden className="gold-rule mt-5 w-24" />
        <h1 className="mt-7 max-w-3xl font-display text-5xl font-light leading-[1.05] text-cream md:text-7xl">
          The Lookbook
        </h1>
        <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-mist">
          Eighteen garments, photographed twice over — once in the city that
          wears them, once under studio glass.
        </p>
      </header>

      {/* Act I — on location, walnut walls */}
      <section className="cv-auto container-luxe pb-24 pt-10 md:pb-32">
        <SectionHeading
          align="left"
          eyebrow="Act I"
          title="On location"
          lede="Rooftops and side streets, after the light goes amber."
        />
        <div className="mt-14 columns-1 gap-7 sm:columns-2 lg:columns-3 [&>*]:mb-7">
          {act1.map((g, i) => (
            <Reveal key={g.id} delay={(i % 3) * 0.07}>
              <figure className="group relative overflow-hidden rounded-2xl bg-charcoal shadow-card">
                <Image
                  src={shot(g)}
                  alt={g.name}
                  width={g.w}
                  height={g.h}
                  sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                  className="w-full object-cover transition-transform duration-1000 [transition-timing-function:var(--ease-luxe)] group-hover:scale-[1.04]"
                />
                <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-scrim/80 to-transparent p-6 pt-14">
                  <p className="font-sans-luxe text-[9px] uppercase tracking-luxe text-gold-soft">
                    Plate {String(g.id).padStart(2, "0")}
                  </p>
                  <p className="mt-1.5 font-display text-lg font-light text-ivory">{g.name}</p>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Act II — in studio. Same walnut wall as Act I (one theme
          throughout); the high-key photography supplies its own light. */}
      <section className="cv-auto py-24 md:py-32">
        <div className="container-luxe">
          <SectionHeading
            align="left"
            eyebrow="Act II"
            title="In studio"
            lede="Seamless paper, hard light, nothing to hide behind."
          />
          <div className="mt-14 grid grid-cols-2 gap-5 md:grid-cols-3 md:gap-7">
            {studio.map((g, i) => (
              <Reveal key={g.id} delay={(i % 3) * 0.07}>
                <figure className="group overflow-hidden rounded-2xl border border-cream/8 bg-charcoal shadow-card">
                  <div className="overflow-hidden">
                    <Image
                      src={shot(g)}
                      alt={g.name}
                      width={g.w}
                      height={g.h}
                      sizes="(min-width: 768px) 33vw, 50vw"
                      className="w-full object-cover transition-transform duration-1000 [transition-timing-function:var(--ease-luxe)] group-hover:scale-[1.04]"
                    />
                  </div>
                  <figcaption className="flex items-baseline justify-between px-5 py-4">
                    <p className="font-display text-[16px] font-light text-cream">{g.name}</p>
                    <p className="font-sans-luxe text-[9px] uppercase tracking-wide-luxe text-gold">
                      {String(g.id).padStart(2, "0")}
                    </p>
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Close */}
      <div className="container-luxe py-24 text-center md:py-32">
        <Reveal>
          <p className="mx-auto max-w-xl font-display text-3xl font-light italic leading-snug text-pearl">
            Photography ends where the fitting begins.
          </p>
          <div className="mt-10">
            <Button href="/shop">Shop the Collection</Button>
          </div>
        </Reveal>
      </div>
    </div>
  );
}
