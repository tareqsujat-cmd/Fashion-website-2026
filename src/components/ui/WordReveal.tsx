"use client";

import { motion, useReducedMotion } from "motion/react";
import { EASE_LUXE, DUR, STAGGER } from "@/lib/motion";

/**
 * A headline that arrives one word at a time — each word rising out of a
 * soft blur on the house curve. No bouncing, no letters spinning in from
 * orbit; type in a boutique is set, not thrown.
 *
 * Splitting is deterministic (whitespace), so server and client agree.
 */
export default function WordReveal({
  text,
  className,
  delay = 0,
}: {
  text: string;
  className?: string;
  delay?: number;
}) {
  const reduced = useReducedMotion();
  const words = text.split(/\s+/).filter(Boolean);

  if (reduced) {
    return <span className={className}>{text}</span>;
  }

  return (
    <span className={className} aria-label={text}>
      {words.map((word, i) => (
        <motion.span
          key={`${word}-${i}`}
          aria-hidden
          className="inline-block will-change-transform"
          initial={{ opacity: 0, y: "0.5em", filter: "blur(6px)" }}
          whileInView={{ opacity: 1, y: "0em", filter: "blur(0px)" }}
          viewport={{ once: true, margin: "0px 0px -60px 0px" }}
          transition={{
            duration: DUR.enter,
            delay: delay + i * STAGGER,
            ease: EASE_LUXE,
          }}
        >
          {word}
          {i < words.length - 1 ? " " : ""}
        </motion.span>
      ))}
    </span>
  );
}
