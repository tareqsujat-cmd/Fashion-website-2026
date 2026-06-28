"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { FiArrowLeft, FiArrowRight } from "react-icons/fi";
import { RiDoubleQuotesL } from "react-icons/ri";
import Section from "@/components/ui/Section";
import SectionHeader from "@/components/ui/SectionHeader";
import Stars from "@/components/ui/Stars";
import { REVIEWS } from "@/lib/products";

export default function Reviews() {
  const [[index, dir], setState] = useState<[number, number]>([0, 0]);
  const review = REVIEWS[index];

  const paginate = (d: number) =>
    setState(([i]) => [(i + d + REVIEWS.length) % REVIEWS.length, d]);

  return (
    <Section id="reviews" className="cv-auto">
      <div className="relative overflow-hidden rounded-[2.5rem] border border-white/10 glass px-6 py-16 md:px-16">
        <SectionHeader
          align="center"
          eyebrow="Voices of the House"
          title="What Our Clients Say"
        />

        <div className="relative mx-auto mt-12 max-w-3xl">
          <RiDoubleQuotesL className="mx-auto mb-6 text-gold/60" size={48} />
          <div className="relative min-h-[220px]">
            <AnimatePresence mode="wait" custom={dir}>
              <motion.blockquote
                key={review.id}
                custom={dir}
                initial={{ opacity: 0, x: dir >= 0 ? 60 : -60 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: dir >= 0 ? -60 : 60 }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col items-center text-center"
              >
                <Stars rating={review.rating} size={18} />
                <p className="mt-6 text-balance font-display text-2xl leading-snug text-cream md:text-3xl">
                  “{review.body}”
                </p>
                <footer className="mt-8">
                  <p className="font-sans-luxe text-sm uppercase tracking-wide-luxe text-cream">
                    {review.name}
                  </p>
                  <p className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-gold">
                    {review.location}
                  </p>
                </footer>
              </motion.blockquote>
            </AnimatePresence>
          </div>

          {/* Controls */}
          <div className="mt-10 flex items-center justify-center gap-6">
            <button
              onClick={() => paginate(-1)}
              aria-label="Previous review"
              data-cursor=""
              className="grid h-11 w-11 place-items-center rounded-full border border-white/20 text-cream transition-colors hover:bg-cream hover:text-noir"
            >
              <FiArrowLeft />
            </button>
            <div className="flex gap-2">
              {REVIEWS.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setState([i, i > index ? 1 : -1])}
                  aria-label={`Go to review ${i + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    i === index ? "w-6 bg-gold" : "w-1.5 bg-cream/30"
                  }`}
                />
              ))}
            </div>
            <button
              onClick={() => paginate(1)}
              aria-label="Next review"
              data-cursor=""
              className="grid h-11 w-11 place-items-center rounded-full border border-white/20 text-cream transition-colors hover:bg-cream hover:text-noir"
            >
              <FiArrowRight />
            </button>
          </div>
        </div>
      </div>
    </Section>
  );
}
