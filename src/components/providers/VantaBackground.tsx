"use client";

import { useEffect, useRef } from "react";
import { usePrefersReducedMotion } from "@/hooks/useMediaQuery";

interface VantaEffect {
  destroy: () => void;
  resize?: () => void;
}

/**
 * Fixed, full-viewport Vanta.js "Clouds" effect rendered behind all content.
 * Tuned to a dark navy palette so it reads as atmosphere, never decoration.
 * Three.js and the effect are imported lazily on the client to keep it out of
 * the SSR / initial bundle. Fully torn down on unmount (no WebGL leaks).
 */
export default function VantaBackground() {
  const ref = useRef<HTMLDivElement>(null);
  const effectRef = useRef<VantaEffect | null>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    if (reduced || !ref.current) return;
    let cancelled = false;

    (async () => {
      const THREE = await import("three");
      // vanta ships its effects as UMD bundles without types
      const CLOUDS = (await import("vanta/dist/vanta.clouds.min")).default as (
        opts: Record<string, unknown>,
      ) => VantaEffect;

      if (cancelled || !ref.current) return;

      effectRef.current = CLOUDS({
        el: ref.current,
        THREE,
        mouseControls: true,
        touchControls: true,
        gyroControls: false,
        minHeight: 200.0,
        minWidth: 200.0,
        speed: 0.7,
        backgroundColor: 0x060708,
        skyColor: 0x0b1220,
        cloudColor: 0x1a2230,
        cloudShadowColor: 0x05070b,
        sunColor: 0x9a7b3f,
        sunGlareColor: 0x6b5326,
        sunlightColor: 0xc8a96a,
      });
    })();

    const onResize = () => effectRef.current?.resize?.();
    window.addEventListener("resize", onResize);

    return () => {
      cancelled = true;
      window.removeEventListener("resize", onResize);
      effectRef.current?.destroy();
      effectRef.current = null;
    };
  }, [reduced]);

  return (
    <div
      aria-hidden
      className="fixed inset-0 -z-10 h-full w-full"
      style={{
        pointerEvents: "none",
        background:
          "radial-gradient(120% 90% at 50% 0%, #0b1220 0%, #060708 60%, #030405 100%)",
      }}
    >
      {/* WebGL canvas mounts here */}
      <div ref={ref} className="absolute inset-0 h-full w-full" />
      {/* Readability overlays layered above the clouds */}
      <div className="vignette absolute inset-0" />
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(6,7,8,0.55) 0%, rgba(6,7,8,0.35) 40%, rgba(6,7,8,0.6) 100%)",
        }}
      />
      {/* Subtle grain */}
      <div
        className="absolute inset-0 opacity-[0.04] mix-blend-overlay"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
        }}
      />
    </div>
  );
}

/** Static fallback used when reduced motion is requested. */
export function StaticBackground() {
  return (
    <div
      aria-hidden
      className="fixed inset-0 -z-10"
      style={{
        background:
          "radial-gradient(120% 90% at 50% 0%, #0b1220 0%, #060708 60%, #030405 100%)",
      }}
    />
  );
}
