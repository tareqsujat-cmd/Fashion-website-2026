import type { ReactNode } from "react";
import Button from "@/components/ui/Button";
import Magnetic from "@/components/ui/Magnetic";
import HeroMedia from "./HeroMedia";
import HeroPin from "./HeroPin";

/**
 * The opening room: a full-viewport fashion film, absolutely clear — no
 * scrim, no wash — hanging over the rest of the page as a veil (HeroPin).
 * Scrolling dissolves the veil in place, uncovering the page that was
 * always beneath it. The sections of the homepage are passed through as
 * children so HeroPin can hold them stationary during the dissolve.
 *
 * Entrance choreography is pure CSS so the first words never wait for
 * JavaScript. Text legibility over the clear film is local only: a tight
 * shadow pocket behind the copy column plus text/drop shadows.
 */

/** One masked word on the house curve. Pure CSS; delay staggers the line. */
function Word({
  children,
  delay,
  className,
}: {
  children: React.ReactNode;
  delay: number;
  className?: string;
}) {
  return (
    <span className={`mask-word ${className ?? ""}`}>
      <span style={{ animationDelay: `${delay}s` }}>{children}</span>
    </span>
  );
}

export default function Hero({ children }: { children: ReactNode }) {
  return (
    <HeroPin
      film={
        <div aria-hidden className="absolute inset-0">
          <HeroMedia />
          {/* NO full-frame scrim: the film shows exactly as graded. This is
              the local shadow pocket behind the copy column only. */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(56% 68% at 22% 52%, rgba(8,4,2,0.44), rgba(8,4,2,0.18) 55%, transparent 74%)",
            }}
          />
        </div>
      }
      cue={
        <div
          aria-hidden
          className="hero-rise absolute bottom-10 left-1/2 z-10 -translate-x-1/2"
          style={{ animationDelay: "1.6s" }}
        >
          <div className="flex flex-col items-center gap-3">
            <span className="font-sans-luxe text-[9px] uppercase tracking-luxe text-pearl [text-shadow:0_1px_8px_rgba(8,4,2,0.8)]">
              Scroll
            </span>
            <span className="block h-12 w-px bg-gradient-to-b from-gold/70 to-transparent" />
          </div>
        </div>
      }
      copy={
        <div className="container-luxe">
          <div className="max-w-3xl">
            <p
              className="hero-rise font-sans-luxe text-[10px] uppercase tracking-luxe text-gold-soft [text-shadow:0_1px_12px_rgba(8,4,2,0.8)] md:text-[11px]"
              style={{ animationDelay: "0.2s" }}
            >
              New Season · Just Dropped
            </p>

            {/* drop-shadow, not text-shadow: the masked word spans clip
                overflow, and a text-shadow would be truncated at each word's
                box. The filter shadows the glyphs AFTER clipping. */}
            <h1 className="mt-8 font-display text-6xl font-light leading-[1.02] text-ivory drop-shadow-[0_2px_14px_rgba(8,4,2,0.6)] md:text-7xl lg:text-[92px]">
              <Word delay={0.35}>Wear</Word> <Word delay={0.45}>it</Word>{" "}
              <Word delay={0.55}>loud.</Word>
              <br />
              <Word delay={0.68}>Keep</Word> <Word delay={0.76}>it</Word>{" "}
              <Word delay={0.85}>
                <em className="font-normal italic text-gold-soft">sharp.</em>
              </Word>
            </h1>

            <p
              className="hero-rise mt-8 max-w-md text-[15px] leading-relaxed text-ivory [text-shadow:0_1px_3px_rgba(8,4,2,0.7),0_4px_18px_rgba(8,4,2,0.6)] md:text-base"
              style={{ animationDelay: "0.95s" }}
            >
              Heavyweight hoodies, bold graphic tees and easy overshirts — cut
              clean, printed to last, and made to be noticed.
            </p>

            <div
              className="hero-rise mt-12 flex flex-wrap items-center gap-8"
              style={{ animationDelay: "1.15s" }}
            >
              <Magnetic>
                <Button href="/shop" size="lg">
                  Shop New In
                </Button>
              </Magnetic>
              <Button
                href="/lookbook"
                variant="ghost"
                className="text-pearl [text-shadow:0_1px_3px_rgba(8,4,2,0.7),0_4px_16px_rgba(8,4,2,0.6)]"
              >
                The Lookbook
              </Button>
            </div>
          </div>
        </div>
      }
    >
      {children}
    </HeroPin>
  );
}
