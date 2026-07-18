"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { EASE_LUXE } from "@/lib/motion";

/**
 * Page transitions: every navigation crossfades in like a gallery light
 * coming up. Opacity ONLY — a transform here would linger on the page
 * wrapper and quietly become the containing block for every fixed and
 * sticky element inside (filter rails, purchase panels). Templates remount
 * per navigation, which is what retriggers the fade.
 */
export default function Template({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reduced ? 0.15 : 0.6, ease: EASE_LUXE }}
    >
      {children}
    </motion.div>
  );
}
