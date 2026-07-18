"use client";

import { useRef, type ReactNode } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";

/**
 * Editorial parallax: the wrapped element drifts a handful of pixels
 * against the scroll, giving a plate real depth on the wall. Range is
 * small on purpose — depth is felt at 30px and mocked at 300px.
 *
 * Rides the native scroll position (which Lenis animates), transform-only.
 */
export default function Parallax({
  children,
  range = 36,
  className,
}: {
  children: ReactNode;
  /** Total drift in px across the element's time on screen. */
  range?: number;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [range / 2, -range / 2]);

  return (
    <motion.div ref={ref} style={reduced ? undefined : { y }} className={className}>
      {children}
    </motion.div>
  );
}
