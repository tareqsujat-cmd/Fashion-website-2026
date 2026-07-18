import Reveal from "@/components/ui/Reveal";
import SectionHeading from "@/components/ui/SectionHeading";
import SceneMarker from "@/components/atmosphere/SceneMarker";
import { REVIEWS } from "@/lib/products";

/**
 * Three voices, no carousel. A testimonial earns trust by being still and
 * few — a wall of rotating five-star cards reads as advertising.
 */
export default function Testimonials() {
  const voices = REVIEWS.slice(0, 3);

  return (
    <section className="cv-auto container-luxe relative py-28 md:py-40">
      <SceneMarker scene="boutique" />
      <SectionHeading
        eyebrow="In Their Words"
        title="Kept, worn, and written home about"
      />

      <div className="mt-16 grid gap-10 md:mt-24 md:grid-cols-3 md:gap-8">
        {voices.map((r, i) => (
          <Reveal key={r.id} delay={i * 0.12}>
            <figure className="flex h-full flex-col rounded-3xl border border-cream/8 bg-charcoal/40 p-9">
              <span aria-hidden className="font-display text-6xl leading-none text-gold/60">
                “
              </span>
              <blockquote className="mt-2 flex-1">
                <p className="font-display text-xl font-light italic leading-relaxed text-pearl">
                  {r.body}
                </p>
              </blockquote>
              <figcaption className="mt-8 border-t border-cream/8 pt-5">
                <p className="font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-cream">
                  {r.name}
                </p>
                <p className="mt-1 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
                  {r.location}
                </p>
              </figcaption>
            </figure>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
