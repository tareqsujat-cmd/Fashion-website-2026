"use client";

import { useEffect, useRef } from "react";
import { usePrefersReducedMotion, useMediaQuery } from "@/hooks/useMediaQuery";

interface VantaEffect {
  destroy: () => void;
  resize?: () => void;
  renderer?: {
    setPixelRatio: (n: number) => void;
    setSize?: (w: number, h: number) => void;
  };
}

const INTRO_KEY = "tc-intro-seen";
const INTRO_DONE_EVENT = "tc-intro-done";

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
  // Skip the WebGL background on phones — it's the single biggest cost on
  // low-power GPUs and the static gradient fallback is nearly identical there.
  // Re-runs (init/teardown) automatically when crossing the breakpoint.
  const isDesktop = useMediaQuery("(min-width: 768px)");

  useEffect(() => {
    if (reduced || !isDesktop || !ref.current) return;
    let cancelled = false;
    let resizeTimer: ReturnType<typeof setTimeout> | undefined;

    const init = async () => {
      if (cancelled || effectRef.current || !ref.current) return;

      const THREE = await import("three");
      // vanta ships its effects as UMD bundles without types
      const CLOUDS = (await import("vanta/dist/vanta.clouds.min")).default as (
        opts: Record<string, unknown>,
      ) => VantaEffect;

      if (cancelled || !ref.current) return;

      const effect = CLOUDS({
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
      effectRef.current = effect;

      // Clouds are soft and out of focus, so rendering the WebGL buffer below
      // display resolution (browser upscales the canvas) is visually identical
      // while cutting fragment-shader cost dramatically — the single biggest
      // win for the always-on background. Also throttles backdrop-filter
      // re-blurs above it, since there are fewer pixels changing per frame.
      effect.renderer?.setPixelRatio(0.7);
      effect.resize?.();
    };

    // Don't render the background under the opaque cinematic intro — wait until
    // it's dismissed (or start immediately if it has already played).
    let waitingForIntro = false;
    const onIntroDone = () => {
      waitingForIntro = false;
      void init();
    };
    if (
      typeof window !== "undefined" &&
      !sessionStorage.getItem(INTRO_KEY)
    ) {
      waitingForIntro = true;
      window.addEventListener(INTRO_DONE_EVENT, onIntroDone, { once: true });
    } else {
      void init();
    }

    // Debounced resize — avoids repeated WebGL re-allocations while dragging.
    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => effectRef.current?.resize?.(), 200);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelled = true;
      clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
      if (waitingForIntro) {
        window.removeEventListener(INTRO_DONE_EVENT, onIntroDone);
      }
      effectRef.current?.destroy();
      effectRef.current = null;
    };
  }, [reduced, isDesktop]);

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
      {/* Readability overlays + grain merged into a single composited layer
          (one repaint region above the animating canvas instead of three). */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.045'/%3E%3C/svg%3E\")," +
            "linear-gradient(180deg, rgba(6,7,8,0.55) 0%, rgba(6,7,8,0.35) 40%, rgba(6,7,8,0.6) 100%)," +
            "radial-gradient(120% 100% at 50% 0%, rgba(6,7,8,0.35) 0%, rgba(6,7,8,0.7) 55%, rgba(6,7,8,0.92) 100%)",
        }}
      />
    </div>
  );
}
