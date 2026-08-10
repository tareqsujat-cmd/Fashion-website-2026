import Reveal from "@/components/ui/Reveal";
import Magnetic from "@/components/ui/Magnetic";
import Button from "@/components/ui/Button";
import ClosingFilm from "./ClosingFilm";

/**
 * The closing send-off: the house film (repurposed from the old intro gate)
 * dissolving into the screen at the foot of the page — the same appearing /
 * disappearing veil as the hero, run in reverse. See ClosingFilm for the
 * mechanism; this only supplies the words.
 */
export default function Invitation() {
  return (
    <ClosingFilm poster="/lookbook/9.2.avif" srcMp4="/assets/videos/hero.mp4">
      <Reveal>
        <p className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold-soft [text-shadow:0_1px_10px_rgba(8,4,2,0.8)]">
          The Latest Drop
        </p>
        <h2 className="mt-6 max-w-2xl font-display text-5xl font-light leading-[1.06] text-ivory text-balance drop-shadow-[0_2px_18px_rgba(8,4,2,0.75)] md:text-7xl">
          Wear it <em className="italic text-gold-soft">first.</em>
        </h2>
        <p className="mx-auto mt-7 max-w-md text-[15px] leading-relaxed text-fog [text-shadow:0_1px_3px_rgba(8,4,2,0.7),0_4px_18px_rgba(8,4,2,0.6)] md:text-base">
          New pieces land every week — printed in small runs, gone when
          they&apos;re gone. Cash on delivery, right across Bangladesh.
        </p>
        <div className="mt-11">
          <Magnetic>
            <Button href="/shop" size="lg">
              Shop New In
            </Button>
          </Magnetic>
        </div>
      </Reveal>
    </ClosingFilm>
  );
}
