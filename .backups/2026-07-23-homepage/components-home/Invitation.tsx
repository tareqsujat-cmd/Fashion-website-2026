import Image from "next/image";
import Reveal from "@/components/ui/Reveal";
import Parallax from "@/components/ui/Parallax";
import Magnetic from "@/components/ui/Magnetic";
import Button from "@/components/ui/Button";
import SceneMarker from "@/components/atmosphere/SceneMarker";

/**
 * The closing plate: a full-bleed night photograph and a single line —
 * an invitation, not a pitch. The last thing before the footer should
 * feel like being handed a card on the way out.
 */
export default function Invitation() {
  return (
    <section className="cv-auto relative overflow-hidden">
      <SceneMarker scene="night" />
      <div className="relative min-h-[70vh] overflow-hidden">
        {/* The photograph sits deeper than the room: oversized and drifting
            against the scroll, so the doorway has real depth. */}
        <Parallax range={90} className="absolute -inset-y-[6%] inset-x-0">
          <Image
            src="/lookbook/9.2.avif"
            alt=""
            fill
            sizes="100vw"
            className="scale-110 object-cover"
          />
        </Parallax>
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(10,5,2,0.72) 0%, rgba(10,5,2,0.35) 45%, rgba(10,5,2,0.85) 100%)",
          }}
        />

        <div className="container-luxe absolute inset-0 flex flex-col items-center justify-center text-center">
          <Reveal>
            <p className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold-soft">
              By Appointment
            </p>
            <h2 className="mt-6 max-w-2xl font-display text-4xl font-light leading-[1.08] text-ivory text-balance md:text-6xl">
              The atelier receives guests, not traffic.
            </h2>
            <p className="mx-auto mt-6 max-w-md text-[15px] leading-relaxed text-fog">
              Private fittings in Dhaka and New York, by arrangement. Bring an
              afternoon; leave with a wardrobe.
            </p>
            <div className="mt-10">
              <Magnetic>
                <Button href="/contact" size="lg">
                  Request an Appointment
                </Button>
              </Magnetic>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
