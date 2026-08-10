"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import { usePrefersReducedMotion } from "@/hooks/useMediaQuery";

/**
 * Lenis smooth scrolling for the storefront.
 *
 * Exposed on `window.lenis` because the intro film pauses scrolling while it
 * plays and resumes it on dismissal. (Lenis's own ambient types declare a
 * different `window.lenis`, hence the casts.) Skipped entirely under reduced
 * motion — inertia scrolling IS motion.
 *
 * ── Resyncing on navigation ────────────────────────────────────────────────
 * Lenis keeps its own idea of where the page is scrolled to (`targetScroll`)
 * and lerps towards it. The router moves the real scroll position on
 * navigation without telling Lenis, so its target goes stale: the first wheel
 * tick on the new page interpolates from the OLD offset and the page appears
 * to lurch. This component lives in the layout, so the instance survives
 * navigation — and therefore so does the stale target.
 *
 * The fix is to resync to wherever the browser actually ended up, rather than
 * forcing 0: that respects a fresh navigation (router scrolls to top) and a
 * back/forward restoration (browser restores the previous offset) alike.
 */
type LenisWindow = { lenis?: Lenis };

export default function SmoothScroll() {
  const reduced = usePrefersReducedMotion();
  const lenisRef = useRef<Lenis | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (reduced) return;

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => 1 - Math.pow(1 - t, 4),
      smoothWheel: true,
    });
    lenisRef.current = lenis;
    (window as unknown as LenisWindow).lenis = lenis;

    let raf = requestAnimationFrame(function loop(time) {
      lenis.raf(time);
      raf = requestAnimationFrame(loop);
    });

    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
      lenisRef.current = null;
      delete (window as unknown as LenisWindow).lenis;
    };
  }, [reduced]);

  useEffect(() => {
    const lenis = lenisRef.current;
    if (!lenis) return;
    // One frame late, so the router's own scroll has already landed and
    // `window.scrollY` is the truth we resync to.
    const id = requestAnimationFrame(() => {
      lenis.scrollTo(window.scrollY, { immediate: true, force: true });
    });
    return () => cancelAnimationFrame(id);
  }, [pathname]);

  return null;
}
