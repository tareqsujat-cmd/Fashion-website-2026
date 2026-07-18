"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import { usePrefersReducedMotion } from "@/hooks/useMediaQuery";

/**
 * Lenis smooth scrolling for the storefront.
 *
 * Exposed on `window.lenis` because the intro film pauses scrolling while it
 * plays and resumes it on dismissal. (Lenis's own ambient types declare a
 * different `window.lenis`, hence the casts.) Skipped entirely under reduced
 * motion — inertia scrolling IS motion.
 */
type LenisWindow = { lenis?: Lenis };
export default function SmoothScroll() {
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    if (reduced) return;

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => 1 - Math.pow(1 - t, 4),
      smoothWheel: true,
    });
    (window as unknown as LenisWindow).lenis = lenis;

    let raf = requestAnimationFrame(function loop(time) {
      lenis.raf(time);
      raf = requestAnimationFrame(loop);
    });

    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
      delete (window as unknown as LenisWindow).lenis;
    };
  }, [reduced]);

  return null;
}
