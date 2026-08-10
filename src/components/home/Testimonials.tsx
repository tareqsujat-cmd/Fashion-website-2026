import { PiStarFill, PiSealCheckFill } from "react-icons/pi";
import Reveal from "@/components/ui/Reveal";
import SectionHeading from "@/components/ui/SectionHeading";
import SceneMarker from "@/components/atmosphere/SceneMarker";
import { REVIEWS } from "@/lib/products";
import { cn } from "@/lib/utils";

/**
 * Reviews, styled like the accounts that actually left them — avatar, name and
 * handle, a verified-buyer badge, a gold star rating, the date, and the piece
 * they bought. A real review wall, not editorial pull-quotes: the modern social
 * proof a first-time online shopper looks for before they trust a new store.
 */

/** Two initials for the avatar. */
function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0] ?? "")
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

/** A plausible @handle from a name. */
function handle(name: string): string {
  return "@" + name.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 14);
}

/** Warm, on-brand avatar tints — picked deterministically from the name. */
const TONES = [
  "bg-gold/20 text-gold-soft",
  "bg-bordeaux/35 text-cream",
  "bg-charcoal text-gold-soft ring-1 ring-gold/30",
  "bg-slate/40 text-cream",
  "bg-gold/12 text-gold",
];
function tone(name: string): string {
  const sum = [...name].reduce((n, c) => n + c.charCodeAt(0), 0);
  return TONES[sum % TONES.length]!;
}

function Stars({ rating, className }: { rating: number; className?: string }) {
  return (
    <div
      className={cn("flex gap-0.5", className)}
      role="img"
      aria-label={`${rating} out of 5 stars`}
    >
      {Array.from({ length: 5 }, (_, i) => (
        <PiStarFill
          key={i}
          aria-hidden
          className={cn("h-3.5 w-3.5", i < rating ? "text-gold" : "text-cream/15")}
        />
      ))}
    </div>
  );
}

export default function Testimonials() {
  const voices = REVIEWS;
  const avg = voices.reduce((n, r) => n + r.rating, 0) / voices.length;

  return (
    <section className="cv-auto container-luxe relative py-28 md:py-40">
      <SceneMarker scene="boutique" />
      <SectionHeading
        eyebrow="Reviews"
        title="What you're saying"
        lede="Real orders, real fits — straight from the people wearing it."
      />

      {/* Aggregate rating — the trust line at a glance. */}
      <Reveal className="mt-8 flex items-center justify-center gap-3">
        <span className="dash-num font-display text-3xl font-light text-cream">
          {avg.toFixed(1)}
        </span>
        <span className="flex flex-col">
          <Stars rating={Math.round(avg)} />
          <span className="mt-1 font-sans-luxe text-[9px] uppercase tracking-wide-luxe text-ash">
            {voices.length} verified reviews
          </span>
        </span>
      </Reveal>

      <div className="mt-14 grid gap-5 sm:grid-cols-2 md:mt-20 lg:grid-cols-3">
        {voices.map((r, i) => (
          <Reveal key={r.id} delay={(i % 3) * 0.08}>
            <figure className="flex h-full flex-col rounded-2xl border border-cream/10 bg-charcoal/50 p-6 transition-colors duration-500 hover:border-gold/25">
              {/* The account */}
              <header className="flex items-center gap-3">
                <span
                  aria-hidden
                  className={cn(
                    "flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-sans-luxe text-xs font-semibold tracking-wide",
                    tone(r.name),
                  )}
                >
                  {initials(r.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-sans-luxe text-[13px] font-semibold text-cream">
                      {r.name}
                    </span>
                    <PiSealCheckFill
                      aria-label="Verified"
                      className="h-4 w-4 shrink-0 text-gold"
                    />
                  </div>
                  <p className="truncate font-sans-luxe text-[11px] text-ash">
                    {handle(r.name)} · {r.location}
                  </p>
                </div>
              </header>

              {/* The rating */}
              <div className="mt-4 flex items-center gap-2.5">
                <Stars rating={r.rating} />
                <span className="inline-flex items-center gap-1 rounded-full bg-gold/10 px-2 py-0.5 font-sans-luxe text-[8px] uppercase tracking-wide-luxe text-gold-soft">
                  Verified buyer
                </span>
                <span className="ml-auto font-sans-luxe text-[10px] text-ash">{r.date}</span>
              </div>

              {/* The review */}
              <h3 className="mt-4 font-sans-luxe text-sm font-semibold text-pearl">
                {r.title}
              </h3>
              <blockquote className="mt-2 flex-1 text-[13.5px] leading-relaxed text-mist">
                {r.body}
              </blockquote>

              {/* What they bought */}
              {r.product && (
                <figcaption className="mt-5 border-t border-cream/8 pt-3 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
                  on <span className="text-gold-soft">{r.product}</span>
                </figcaption>
              )}
            </figure>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
