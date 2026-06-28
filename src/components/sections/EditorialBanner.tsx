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
    <section ref={ref} className="relative my-12 h-[80vh] overflow-hidden">
      <motion.div style={{ y, scale }} className="absolute inset-0 -z-0">
        <Image
          src={img("editorial-banner", 1600, 1000)}
          alt="Tareq and Co campaign — Crafted to Endure"
          fill
          sizes="100vw"
          className="object-cover"
        />
      </motion.div>
      <div className="absolute inset-0 bg-gradient-to-r from-noir/90 via-noir/40 to-noir/70" />

      <div className="container-luxe relative z-10 flex h-full flex-col justify-center">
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
    </section>
  );
}
