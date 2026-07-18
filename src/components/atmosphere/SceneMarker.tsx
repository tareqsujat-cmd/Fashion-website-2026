"use client";

import { useEffect, useRef } from "react";
import { setAmbienceScene, type AmbienceScene } from "@/lib/ambience";

/**
 * Declares which room of the house a section is. When the section's middle
 * band crosses the viewport's middle band, the ambience bus is told and the
 * Atmosphere re-lights itself (and, one day, the sound engine re-scores).
 * Renders an invisible full-bleed probe; the parent must be positioned.
 */
export default function SceneMarker({ scene }: { scene: AmbienceScene }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setAmbienceScene(scene);
      },
      // Fires while the section owns the centre of the screen.
      { rootMargin: "-40% 0px -40% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [scene]);

  return <div ref={ref} aria-hidden className="pointer-events-none absolute inset-0" />;
}
