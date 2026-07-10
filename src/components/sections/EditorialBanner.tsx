"use client";

import Image from "next/image";
import { useRef } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import Button from "@/components/ui/Button";
import TextReveal from "@/components/ui/TextReveal";
import { img } from "@/lib/utils";

/** Full-bleed parallax editorial banner with masked headline. */
export default function EditorialBanner() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], ["-12%", "12%"]);
  const scale = useTransform(scrollYProgress, [0, 1], [1.15, 1]);

  return (
    <section ref={ref} className="relative py-16 md:py-24">
      {/* Floating framed campaign card — the liquid background frames it through
          the container gutters and vertical breathing room, so it reads as a
          layered editorial plate rather than a full-bleed mask. */}
      <div className="container-luxe">
        <div className="relative h-[68vh] min-h-[440px] overflow-hidden rounded-[2rem] ring-1 ring-white/10 shadow-luxe">
          <motion.div style={{ y, scale }} className="absolute inset-0">
            <Image
              src={img("editorial-banner", 1600, 1000)}
              alt="Tareq and Co campaign — Crafted to Endure"
              fill
              sizes="(max-width:1440px) 92vw, 1360px"
              className="object-cover"
            />
          </motion.div>
          {/* Lighter, left-anchored scrim — legibility only, image stays visible. */}
          <div className="absolute inset-0 bg-gradient-to-r from-noir/80 via-noir/25 to-transparent" />

          <div className="relative z-10 flex h-full flex-col justify-center px-8 md:px-16">
        <motion.span
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="font-sans-luxe text-[11px] uppercase tracking-luxe text-gold"
        >
          The Philosophy
        </motion.span>
        <TextReveal
          as="h2"
          text="Crafted to be worn for a lifetime"
          className="mt-4 max-w-3xl font-display text-5xl leading-[1.02] text-cream md:text-7xl"
        />
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.3 }}
          className="mt-6 max-w-lg text-pretty font-body text-base leading-relaxed text-fog"
        >
          We reject the disposable. Every garment is conceived as an heirloom —
          built from the finest natural fibres, finished by hand, and designed to
          age beautifully alongside you.
        </motion.p>
            <div className="mt-10">
              <Button href="/about" variant="gold" size="lg">
                Our Atelier Story
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
