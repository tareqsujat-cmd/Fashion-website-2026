"use client";

import { useEffect, useRef, useState } from "react";
import {
  useHasFinePointer,
  useMediaQuery,
  usePrefersReducedMotion,
} from "@/hooks/useMediaQuery";
import { onAmbienceScene, type AmbienceScene } from "@/lib/ambience";
import { createField, drawField, type Field } from "@/lib/crystal-engine";
import { DEFAULT_THEME, type CrystalConfig } from "@/lib/theme";

/**
 * Per-scene lighting: each room of the house re-weights the light pools.
 * Values are opacity multipliers applied over 2.5s — the room re-lights
 * like evening settling, never like a switch.
 */
const SCENE_LIGHT: Record<
  AmbienceScene,
  { a: number; b: number; c: number; glint: number; spot: number }
> = {
  /* `spot` is the section-follow spotlight: full in the product rooms (the
     boutique) where a garment sits at the centre of the screen, quieter in the
     story/gallery rooms, and low and dramatic at night. Because SceneMarker
     fires when a section OWNS the centre of the viewport, brightening by scene
     is, in practice, lighting whatever the visitor is looking at. */
  boutique: { a: 1, b: 1, c: 1, glint: 1, spot: 1 },
  /* The atelier used to dim itself behind a bright linen wall; the light
     rooms were retired (one walnut theme throughout), so it now reads as
     working light — softer shadow, full glint. The spot contrast between
     rooms is wide on purpose: the light visibly follows you into product. */
  atelier: { a: 0.9, b: 0.75, c: 1, glint: 1, spot: 0.45 },
  gallery: { a: 0.85, b: 0.65, c: 1, glint: 1, spot: 0.38 },
  night: { a: 0.35, b: 1, c: 0.5, glint: 0.35, spot: 0.14 },
};

/**
 * The living background: warm architectural light moving across walnut.
 *
 * Composited layers, deepest first:
 *   1.  the ground — a still espresso-to-walnut wash (the material itself)
 *   1b. silk sheen — two whisper bands of light through cloth, UNDER the
 *       facets, so the geometry drifts over a breathing textile
 *   2.  pool A — champagne sunlight, drifting on a 97s clock
 *   3.  pool B — a mahogany shadow-pool answering on 127s
 *   4.  pool C — low honey bounce-light turning on 151s
 *   4b. the section-follow spotlight — a warm pool holding the centre of the
 *       screen, brightening in the product rooms so the light is always on the
 *       row the visitor is looking at, dimming for story and night
 *   5.  the glint — a soft ivory sun spot that swells on a 73s tide and
 *       leans a few pixels toward the hand
 * plus a crystal field (canvas) and two warmth veils driven by scroll: the
 * top of a page sits in morning champagne, the foot settles into espresso.
 *
 * The crystal field replaced the old dust motes, which were 0.8–2.6px circles
 * at ≤0.26 alpha and read as nothing at all. It is now edge-lit facets on three
 * parallax depths, each a bitmap cut once at mount — the geometry lives in
 * `@/lib/crystal-engine`, shared with the admin appearance editor so the two
 * can never diverge. Its dials arrive as the `crystal` prop, read from the
 * published theme, so an administrator re-pitches the field without a deploy.
 *
 * The clocks are prime so the layers' superposition never visibly repeats —
 * no start, no end, no direction. Everything animates transform/opacity
 * only; the single rAF loop below drives the field, the mouse lean and the
 * scroll veils together, and stops entirely when the tab hides.
 *
 * The ground and light pools read the theme too: the ground gradient is built
 * from `--color-*` tokens (so a palette change re-skins it for free), and the
 * pools scale their opacity by `--atmo-pool`, the published pool intensity.
 *
 * Reduced motion ⇒ CSS animations freeze (global rule), the loop never
 * starts, and the sky becomes a still, well-composed painting.
 */

export default function Atmosphere({
  crystal = DEFAULT_THEME.crystal,
}: {
  crystal?: CrystalConfig;
}) {
  const reduced = usePrefersReducedMotion();
  const small = useMediaQuery("(max-width: 768px)");
  const fine = useHasFinePointer();
  const { visibility, density, scale, drift, spin, shapeSet, edge } = crystal;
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
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0;
    let h = 0;
    // Cut once at mount from the published dials; the frame loop never
    // allocates again. Positions are normalised 0→1, so a resize needs no
    // rebuild — only the canvas backing store changes.
    let field: Field | null = null;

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
    if (ctx) field = createField(shapeSet, edge, density, small, dpr);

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

      if (ctx && field) {
        ctx.clearRect(0, 0, w, h);
        drawField(ctx, field, w, h, dt, { visibility, scale, drift, spin });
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
  }, [reduced, small, fine, visibility, density, scale, drift, spin, shapeSet, edge]);

  return (
    <>
      <div aria-hidden className="fixed inset-0 -z-10 overflow-hidden">
      {/* 1 · The ground: the material the light falls on. Still. Built from
             the palette tokens, so a published theme re-skins it for free. */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(168deg, var(--color-ink) 0%, var(--color-noir) 48%, var(--color-navy-deep) 78%, var(--color-navy-deep) 100%)",
        }}
      />

      {/* 1b · Silk sheen: light through cloth, sitting UNDER the facets so the
             geometry drifts over a breathing textile — dynamic and couture at
             once. Two whisper-alpha bands on slow diagonals; scaled by the
             pool-intensity dial like everything else in the room. */}
      <div
        className="silk-a absolute -inset-[30%]"
        style={{
          opacity: "calc(var(--atmo-pool, 1) * 1)",
          background:
            "linear-gradient(115deg, transparent 34%, rgba(242,232,214,0.13) 50%, rgba(226,196,142,0.09) 55%, transparent 68%)",
        }}
      />
      <div
        className="silk-b absolute -inset-[30%]"
        style={{
          opacity: "calc(var(--atmo-pool, 1) * 0.85)",
          background:
            "linear-gradient(70deg, transparent 38%, rgba(226,196,142,0.10) 51%, transparent 64%)",
        }}
      />

      {/* 2 · Pool A: champagne sunlight from the upper left, 61s. Opacity is
             the scene weight × the published pool intensity (--atmo-pool). */}
      <div
        className="atmo-pool-a absolute -inset-[22%]"
        style={{
          opacity: `calc(var(--atmo-pool, 1) * ${light.a})`,
          transition: relight,
          background:
            "radial-gradient(46% 40% at 27% 20%, rgba(201, 162, 101, 0.26), rgba(178, 128, 68, 0.09) 55%, transparent 74%)",
        }}
      />

      {/* 3 · Pool B: a mahogany shadow answering from the lower right, 83s */}
      <div
        className="atmo-pool-b absolute -inset-[22%]"
        style={{
          opacity: `calc(var(--atmo-pool, 1) * ${light.b})`,
          transition: relight,
          background:
            "radial-gradient(52% 44% at 74% 80%, rgba(92, 54, 28, 0.6), rgba(46, 26, 13, 0.24) 58%, transparent 76%)",
        }}
      />

      {/* 4 · Pool C: low honey bounce-light crossing the middle, 103s */}
      <div
        className="atmo-pool-c absolute -inset-[24%]"
        style={{
          opacity: `calc(var(--atmo-pool, 1) * ${light.c})`,
          transition: relight,
          background:
            "radial-gradient(58% 34% at 55% 52%, rgba(172, 118, 58, 0.16), rgba(140, 96, 48, 0.06) 55%, transparent 76%)",
        }}
      />

      {/* 4b · The section-follow spotlight: a soft warm pool holding the
             CENTRE of the screen, where a product row sits as it scrolls
             through. It brightens in the product rooms and dims in the story
             and night rooms (light.spot, eased over 2.5s like the pools) —
             so the light is always strongest on the piece the visitor is
             actually looking at. It breathes vertically (CSS) so the lit zone
             feels alive, not pinned. Product-first by construction. */}
      <div
        className="spot-breathe absolute inset-0"
        style={{
          opacity: `calc(var(--atmo-pool, 1) * ${light.spot})`,
          transition: relight,
          background:
            "radial-gradient(64% 50% at 50% 48%, rgba(232, 202, 148, 0.30), rgba(201, 162, 101, 0.11) 50%, transparent 74%)",
        }}
      />

      {/* 5 · The glint: an ivory sun spot on a 47s tide; the wrapper leans
             toward the hand (JS), the inner layer swells (CSS). Scene light
             sits on its own wrapper so it never fights either of those. */}
      <div
        style={{ opacity: `calc(var(--atmo-pool, 1) * ${light.glint})`, transition: relight }}
        className="absolute inset-0"
      >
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

      {/* The field sits BEHIND the page, with the light pools (-z-10), and
          paints over them because it comes later in the DOM at the same
          depth. It was once at z-90, in FRONT of everything: harmless while
          the particles were 2px of near-invisible dust, but the facets that
          replaced them are an order of magnitude more present, and bright
          edges crossing a garment photograph is a merchandising cost, not a
          styling one. The atmosphere is the room; the clothes hang in front
          of it. pointer-events: none, always. */}
      {!reduced && (
        <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
          <canvas ref={canvasRef} className="absolute inset-0" />
        </div>
      )}
    </>
  );
}
