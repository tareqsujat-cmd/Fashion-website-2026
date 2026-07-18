import { cn } from "@/lib/utils";
import Reveal from "./Reveal";
import WordReveal from "./WordReveal";

/**
 * Editorial section opening: a tracked gold eyebrow over a large Cormorant
 * headline, with an optional lede. The eyebrow and rule fade up as a block;
 * the headline itself arrives word by word out of a soft blur — the same
 * choreography on every section, because one motion language is the point.
 */
export default function SectionHeading({
  eyebrow,
  title,
  lede,
  tone = "dark",
  align = "center",
  className,
}: {
  eyebrow: string;
  title: string;
  lede?: string;
  tone?: "dark" | "light";
  align?: "center" | "left";
  className?: string;
}) {
  const dark = tone === "dark";
  return (
    <div
      className={cn(
        "max-w-3xl",
        align === "center" ? "mx-auto text-center" : "text-left",
        className,
      )}
    >
      <Reveal y={18}>
        <p
          className={cn(
            "font-sans-luxe text-[10px] uppercase tracking-luxe",
            dark ? "text-gold" : "text-oak",
          )}
        >
          {eyebrow}
        </p>
        <div
          aria-hidden
          className={cn("gold-rule mt-5 w-24", align === "center" && "mx-auto")}
        />
      </Reveal>
      <h2
        className={cn(
          "mt-7 font-display text-4xl font-light leading-[1.08] text-balance md:text-5xl lg:text-6xl",
          dark ? "text-cream" : "text-sepia",
        )}
      >
        <WordReveal text={title} delay={0.12} />
      </h2>
      {lede && (
        <Reveal y={22} delay={0.3}>
          <p
            className={cn(
              "mt-6 text-[15px] leading-relaxed text-pretty md:text-base",
              dark ? "text-mist" : "text-umber",
            )}
          >
            {lede}
          </p>
        </Reveal>
      )}
    </div>
  );
}
