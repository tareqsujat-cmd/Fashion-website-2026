"use client";

import { useEffect, useRef, useState } from "react";
import {
  useHasFinePointer,
  useMediaQuery,
  usePrefersReducedMotion,
} from "@/hooks/useMediaQuery";
import { onAmbienceScene, type AmbienceScene } from "@/lib/ambience";

/**
 * Per-scene lighting: each room of the house re-weights the light pools.
 * Values are opacity multipliers applied over 2.5s — the room re-lights
 * like evening settling, never like a switch.
 */
const SCENE_LIGHT: Record<AmbienceScene, { a: number; b: number; c: number; glint: number }> = {
  boutique: { a: 1, b: 1, c: 1, glint: 1 },
  /* The atelier used to dim itself behind a bright linen wall; the light
     rooms were retired (one walnut theme throughout), so it now reads as
     working light — softer shadow, full glint. */
  atelier: { a: 0.9, b: 0.75, c: 1, glint: 1 },
  gallery: { a: 0.85, b: 0.65, c: 1, glint: 1 },
  night: { a: 0.35, b: 1, c: 0.5, glint: 0.35 },
};

/**
 * The living background: warm architectural light moving across walnut.
 *
 * Five composited layers, deepest first:
 *   1. the ground — a still espresso-to-walnut wash (the material itself)
 *   2. pool A — champagne sunlight, drifting on a 97s clock
 *   3. pool B — a mahogany shadow-pool answering on 127s
 *   4. pool C — low honey bounce-light turning on 151s
 *   5. the glint — a soft ivory sun spot that swells on a 73s tide and
 *      leans a few pixels toward the hand
 * plus dust motes (canvas) and two warmth veils driven by scroll: the top
 * of a page sits in morning champagne, the foot settles into espresso.
 *
 * The clocks are prime so the layers' superposition never visibly repeats —
 * no start, no end, no direction. Everything animates transform/opacity
 * only; the single rAF loop below drives dust, the mouse lean and the
 * scroll veils together, and stops entirely when the tab hides.
 *
 * Reduced motion ⇒ CSS animations freeze (global rule), the loop never
 * starts, and the sky becomes a still, well-composed painting.
 */

interface Mote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  phase: number;
}

export default function Atmosphere() {
  const reduced = usePrefersReducedMotion();
  const small = useMediaQuery("(max-width: 768px)");
  const fine = useHasFinePointer();
  const [scene, setScene] = useState<AmbienceScene>("boutique");
  useEffect(() => onAmbienceScene(setScene), []);
  const light = SCENE_LIGHT[scene];
  const relight = "opacity 2500ms var(--ease-luxe)";
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const leanRef = useRef<HTMLDivElement>(null);
  const veilHiRef = useRef<HTMLDivElement>(null);
  const veilLoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reduced) return;

    const canvas = canvasRef.current;
    const lean = leanRef.current;
    const veilHi = veilHiRef.current;
    const veilLo = veilLoRef.current;
    if (!canvas || !lean || !veilHi || !veilLo) return;

    const deviceMemory = (navigator as { deviceMemory?: number }).deviceMemory;
    const lowPower = deviceMemory !== undefined && deviceMemory < 2;

    const ctx = lowPower ? null : canvas.getContext("2d");
    const count = small ? 20 : 46;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0;
    let h = 0;
    let motes: Mote[] = [];

    const seed = () => {
      motes = Array.from({ length: count }, () => ({
        x: Math.random(),
        y: Math.random(),
        r: 0.8 + Math.random() * 1.8,
        vx: (Math.random() - 0.3) * 8,
        vy: -(3 + Math.random() * 8),
        alpha: 0.08 + Math.random() * 0.18,
        phase: Math.random() * Math.PI * 2,
      }));
    };

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      if (ctx) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };
    resize();
    if (ctx) seed();

    /* Mouse lean: the glint drifts a few pixels toward the hand. Target is
       set by pointermove; the loop eases toward it so slowly (τ ≈ 1.2s)
       that the response is felt, never seen. */
    let mxT = 0;
    let myT = 0;
    let mx = 0;
    let my = 0;
    const onPointer = (e: PointerEvent) => {
      mxT = (e.clientX / w - 0.5) * 26;
      myT = (e.clientY / h - 0.5) * 18;
    };
    if (fine) window.addEventListener("pointermove", onPointer, { passive: true });

    /* Scroll warmth: 0 at the top of any page (morning light), 1 at the
       foot (evening espresso). Same slow easing as the lean. */
    let warmT = 0;
    let warm = 0;

    let raf = 0;
    let last = performance.now();
    let running = true;

    const tick = (now: number) => {
      if (!running) return;
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;

      // Ease everything on the same lazy clock (frame-rate independent).
      const k = 1 - Math.exp(-dt * 0.8);
      mx += (mxT - mx) * k;
      my += (myT - my) * k;

      const span = document.documentElement.scrollHeight - h;
      warmT = span > 0 ? Math.min(1, Math.max(0, window.scrollY / span)) : 0;
      warm += (warmT - warm) * k;

      lean.style.transform = `translate3d(${mx.toFixed(2)}px, ${my.toFixed(2)}px, 0)`;
      veilHi.style.opacity = (0.85 * Math.max(0, 1 - warm * 2.2)).toFixed(3);
      veilLo.style.opacity = (0.6 * Math.max(0, warm * 1.6 - 0.35)).toFixed(3);

      if (ctx) {
        ctx.clearRect(0, 0, w, h);
        for (const m of motes) {
          m.x += (m.vx * dt) / w;
          m.y += (m.vy * dt) / h;
          m.phase += dt * 0.6;
          if (m.y < -0.02) m.y = 1.02;
          if (m.x < -0.02) m.x = 1.02;
          if (m.x > 1.02) m.x = -0.02;
          const twinkle = 0.75 + 0.25 * Math.sin(m.phase);
          ctx.beginPath();
          ctx.arc(m.x * w, m.y * h, m.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(226, 196, 142, ${(m.alpha * twinkle).toFixed(3)})`;
          ctx.fill();
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const onVisibility = () => {
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(raf);
      } else if (!running) {
        running = true;
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };
    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(resize, 150);
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("resize", onResize);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.clearTimeout(resizeTimer);
      if (fine) window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", onResize);
    };
  }, [reduced, small, fine]);

  return (
    <>
      <div aria-hidden className="fixed inset-0 -z-10 overflow-hidden">
      {/* 1 · The ground: the material the light falls on. Still. */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(168deg, #241810 0%, #1B120A 48%, #150D07 78%, #120B06 100%)",
        }}
      />

      {/* 2 · Pool A: champagne sunlight from the upper left, 61s */}
      <div
        className="atmo-pool-a absolute -inset-[22%]"
        style={{
          opacity: light.a,
          transition: relight,
          background:
            "radial-gradient(46% 40% at 27% 20%, rgba(201, 162, 101, 0.26), rgba(178, 128, 68, 0.09) 55%, transparent 74%)",
        }}
      />

      {/* 3 · Pool B: a mahogany shadow answering from the lower right, 83s */}
      <div
        className="atmo-pool-b absolute -inset-[22%]"
        style={{
          opacity: light.b,
          transition: relight,
          background:
            "radial-gradient(52% 44% at 74% 80%, rgba(92, 54, 28, 0.6), rgba(46, 26, 13, 0.24) 58%, transparent 76%)",
        }}
      />

      {/* 4 · Pool C: low honey bounce-light crossing the middle, 103s */}
      <div
        className="atmo-pool-c absolute -inset-[24%]"
        style={{
          opacity: light.c,
          transition: relight,
          background:
            "radial-gradient(58% 34% at 55% 52%, rgba(172, 118, 58, 0.16), rgba(140, 96, 48, 0.06) 55%, transparent 76%)",
        }}
      />

      {/* 5 · The glint: an ivory sun spot on a 47s tide; the wrapper leans
             toward the hand (JS), the inner layer swells (CSS). Scene light
             sits on its own wrapper so it never fights either of those. */}
      <div style={{ opacity: light.glint, transition: relight }} className="absolute inset-0">
        <div ref={leanRef} className="absolute inset-0 will-change-transform">
          <div
            className="atmo-glint absolute -inset-[10%]"
            style={{
              background:
                "radial-gradient(28% 24% at 38% 30%, rgba(242, 232, 214, 0.12), transparent 72%)",
            }}
          />
        </div>
      </div>

      {/* Warmth veils, scroll-driven: morning at the top of a page… */}
      <div
        ref={veilHiRef}
        className="absolute inset-0"
        style={{
          opacity: 0.85,
          background:
            "radial-gradient(75% 50% at 50% 0%, rgba(226, 196, 142, 0.1), transparent 65%)",
        }}
      />
      {/* …settling into deep espresso at the foot. */}
      <div
        ref={veilLoRef}
        className="absolute inset-0"
        style={{
          opacity: 0,
          background:
            "linear-gradient(180deg, transparent 30%, rgba(18, 11, 6, 0.55) 100%)",
        }}
      />

      </div>

      {/* The dust rides ABOVE the page (z-90, under the fixed chrome at
          z-100): motes hang in the air between the visitor and the room,
          so they catch the eye over the hero film and the photography too —
          where the visitor actually looks. At 1–3px and ≤0.26 alpha they
          read as air, not dirt. pointer-events: none, always. */}
      {!reduced && (
        <div aria-hidden className="pointer-events-none fixed inset-0 z-[90]">
          <canvas ref={canvasRef} className="absolute inset-0" />
        </div>
      )}
    </>
  );
}
