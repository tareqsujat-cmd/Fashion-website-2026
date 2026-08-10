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
 *
 * ── Why this is FAST, not slow ─────────────────────────────────────────────
 * Nearly every storefront route is statically generated and prefetched, so the
 * next page is already in the browser when you click: the navigation itself
 * costs ~nothing. That makes this fade the ONLY thing standing between a click
 * and a readable page — it is perceived latency we are choosing to add. At the
 * original 0.6s it made an instant navigation feel sluggish, and hid the
 * content (from opacity 0) for over half a second on every single click.
 *
 * 0.22s with an ease-out still reads as a deliberate crossfade rather than a
 * hard cut, but lands under the ~250ms threshold where a transition stops
 * feeling like waiting. Starting at 0.35 rather than 0 means text is legible
 * almost immediately instead of appearing from nothing.
 */
export default function Template({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={{ opacity: reduced ? 1 : 0.35 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reduced ? 0 : 0.22, ease: EASE_LUXE }}
    >
      {children}
    </motion.div>
  );
}
