import Link from "next/link";
import Image from "next/image";
import Reveal from "@/components/ui/Reveal";
import SectionHeading from "@/components/ui/SectionHeading";
import Button from "@/components/ui/Button";
import SceneMarker from "@/components/atmosphere/SceneMarker";
import { GARMENTS, shot } from "@/lib/lookbook";

/**
 * The gallery wall: a strict magazine grid of lookbook plates. Every frame
 * links into the lookbook proper; real image dimensions come from the
 * shoot data so nothing shifts as plates arrive.
 */
const WALL = [1, 3, 5, 8, 9, 7] as const;

export default function Gallery() {
  const plates = WALL.map((id) => GARMENTS.find((g) => g.id === id)).filter(
    (g): g is NonNullable<typeof g> => !!g,
  );

  return (
    <section className="cv-auto container-luxe relative py-28 md:py-40">
      <SceneMarker scene="gallery" />
      <SectionHeading
        eyebrow="The Gallery"
        title="Plates from the season's shoot"
        lede="Photographed on location and in studio, printed here exactly as they left the darkroom."
      />

      <div className="mt-16 columns-2 gap-5 md:mt-24 md:columns-3 md:gap-7 [&>*]:mb-5 md:[&>*]:mb-7">
        {plates.map((g, i) => (
          <Reveal key={g.id} delay={(i % 3) * 0.08}>
            <Link
              href="/lookbook"
              data-cursor="view"
              className="group relative block overflow-hidden rounded-2xl bg-charcoal"
            >
              <Image
                src={shot(g)}
                alt={g.name}
                width={g.w}
                height={g.h}
                sizes="(min-width: 768px) 33vw, 50vw"
                className="w-full object-cover transition-transform duration-1000 [transition-timing-function:var(--ease-luxe)] group-hover:scale-[1.05]"
              />
              <span className="absolute inset-0 bg-gradient-to-t from-scrim/70 to-transparent opacity-0 transition-opacity duration-700 group-hover:opacity-100" />
              <span className="absolute inset-x-0 bottom-0 translate-y-2 p-6 opacity-0 transition-all duration-700 [transition-timing-function:var(--ease-luxe)] group-hover:translate-y-0 group-hover:opacity-100">
                <span className="font-display text-lg font-light text-ivory">
                  {g.name}
                </span>
              </span>
            </Link>
          </Reveal>
        ))}
      </div>

      <Reveal className="mt-14 text-center">
        <Button href="/lookbook" variant="ghost">
          Open the Lookbook
        </Button>
      </Reveal>
    </section>
  );
}
