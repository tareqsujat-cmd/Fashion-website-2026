import Image from "next/image";
import Section from "@/components/ui/Section";
import SectionHeader from "@/components/ui/SectionHeader";
import { RevealGroup, RevealItem } from "@/components/ui/Reveal";
import { FiInstagram } from "react-icons/fi";
import { img } from "@/lib/utils";

const POSTS = Array.from({ length: 6 }, (_, i) => ({
  seed: `insta-${i}`,
  likes: 1200 + i * 213,
}));

export default function InstagramGallery() {
  return (
    <Section id="instagram" className="cv-auto">
      <SectionHeader
        align="center"
        eyebrow="@tareqandco"
        title="Follow the House"
        description="Behind the seams, campaign previews and the world of Tareq and Co."
      />

      <RevealGroup
        className="mt-14 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
        stagger={0.06}
      >
        {POSTS.map((p) => (
          <RevealItem key={p.seed}>
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noopener noreferrer"
              data-cursor="Follow"
              className="group relative block aspect-square overflow-hidden rounded-xl"
            >
              <Image
                src={img(p.seed, 500, 500)}
                alt="Instagram post"
                fill
                sizes="(max-width:640px) 50vw, 16vw"
                className="object-cover transition-transform duration-700 group-hover:scale-110"
              />
              <div className="absolute inset-0 flex items-center justify-center bg-noir/60 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                <FiInstagram className="text-cream" size={24} />
              </div>
            </a>
          </RevealItem>
        ))}
      </RevealGroup>
    </Section>
  );
}
