"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import Section from "@/components/ui/Section";
import SectionHeader from "@/components/ui/SectionHeader";
import { img } from "@/lib/utils";
import { cn } from "@/lib/utils";

const LOOKS = [
  { id: "01", name: "Nocturne", desc: "Evening tailoring in obsidian wool", seed: "look-1" },
  { id: "02", name: "Atelier Light", desc: "Cashmere layers in winter white", seed: "look-2" },
  { id: "03", name: "Boulevard", desc: "City outerwear, camel & charcoal", seed: "look-3" },
  { id: "04", name: "Maison Rouge", desc: "Statement bordeaux for the season", seed: "look-4" },
];

/** Hover-to-reveal interactive lookbook index. */
export default function LookbookTeaser() {
  const [active, setActive] = useState(LOOKS[0]);

  return (
    <Section id="lookbook" className="cv-auto">
      <SectionHeader
        eyebrow="AW Campaign"
        title="The Lookbook"
        description="Four moods, one philosophy. Hover to preview the season's defining silhouettes."
        cta={{ label: "Full lookbook", href: "/lookbook" }}
      />

      <div className="mt-14 grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Index list */}
        <ul className="flex flex-col lg:col-span-7">
          {LOOKS.map((look) => (
            <li key={look.id}>
              <Link
                href="/lookbook"
                data-cursor="View"
                onMouseEnter={() => setActive(look)}
                className={cn(
                  "group flex items-center justify-between gap-4 border-b border-white/10 py-6 transition-colors",
                  active.id === look.id && "border-gold/40",
                )}
              >
                <div className="flex items-baseline gap-5">
                  <span className="font-sans-luxe text-xs text-gold">
                    {look.id}
                  </span>
                  <span
                    className={cn(
                      "font-display text-4xl transition-all duration-500 md:text-6xl",
                      active.id === look.id
                        ? "translate-x-2 text-cream"
                        : "text-fog/50 group-hover:text-fog",
                    )}
                  >
                    {look.name}
                  </span>
                </div>
                <span className="hidden max-w-[180px] text-right text-xs text-mist md:block">
                  {look.desc}
                </span>
              </Link>
            </li>
          ))}
        </ul>

        {/* Preview */}
        <div className="relative aspect-[3/4] overflow-hidden rounded-3xl lg:col-span-5">
          <AnimatePresence mode="wait">
            <motion.div
              key={active.id}
              initial={{ opacity: 0, scale: 1.05 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0"
            >
              <Image
                src={img(active.seed, 700, 950)}
                alt={active.name}
                fill
                sizes="(max-width:1024px) 100vw, 40vw"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-noir/70 to-transparent" />
              <div className="absolute bottom-6 left-6">
                <p className="font-display text-3xl text-cream">{active.name}</p>
                <p className="text-sm text-fog">{active.desc}</p>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </Section>
  );
}
