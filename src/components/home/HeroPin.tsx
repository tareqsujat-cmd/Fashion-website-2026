"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";

/**
 * The veil.
 *
 * The illusion, per the brief: the page has ALWAYS been there; the hero
 * film is a curtain lying over it, and scrolling dissolves the curtain in
 * place. Nothing slides in, nothing rises, nothing arrives — the world
 * beneath is simply uncovered.
 *
 * How the layers achieve it:
 *
 *   · The film + copy + cue live on a position:fixed overlay (z-30).
 *     fixed, deliberately NOT sticky — sticky pins against the nearest
 *     scroll-container ancestor and silently died twice on the real
 *     machine; fixed pins against the viewport unconditionally.
 *
 *   · The hero's slot in normal flow is ONE empty viewport (the runway):
 *     the dissolve costs exactly one viewport-height of scrolling.
 *
 *   · The rest of the page is counter-translated: during the dissolve its
 *     y is (-vh + scrollY), which cancels scroll movement exactly — the
 *     next section stands perfectly still at the top of the viewport
 *     behind the veil. At scrollY = vh the translation reaches 0, i.e.
 *     natural flow position, so the handoff to ordinary scrolling is
 *     mathematically seamless — no jump is possible.
 *
 * Choreography over the one-viewport dissolve, all compositor-friendly:
 *   cue    fades 2–12%
 *   copy   fades 5–35%, drifts up 16px, settles to 98.5% scale
 *   film   dissolves 15–98% (zero exactly as natural flow resumes),
 *          washing out slightly — a touch less saturation and light, and
 *          1.5px of blur in its final phase — as if light dissolves it
 *
 * The overlay is pointer-events-none throughout (only the copy block
 * accepts clicks while visible) and visibility:hidden once dissolved, so
 * the dead veil costs neither hit-testing nor compositing.
 *
 * Reduced motion: a plain one-viewport hero, children in ordinary flow —
 * no veil, no counter-translation, no extra scroll distance.
 */
export default function HeroPin({
  film,
  cue,
  copy,
  children,
}: {
  film: ReactNode;
  cue: ReactNode;
  copy: ReactNode;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const [vh, setVh] = useState(0);

  useEffect(() => {
    const measure = () => setVh(window.innerHeight);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const { scrollY } = useScroll();

  /** 0 → 1 across the one-viewport dissolve. */
  const progress = useTransform(scrollY, [0, vh || 1], [0, 1]);

  /* The counter-translation. Before vh is measured (SSR, first paint) it
     is 0 — the page sits in natural flow, invisible behind the still-
     opaque veil, so the correction on mount is never seen. */
  const restY = useTransform(scrollY, (y) =>
    vh ? -vh + Math.min(y, vh) : 0,
  );

  const cueOpacity = useTransform(progress, [0.02, 0.12], [1, 0]);
  const copyOpacity = useTransform(progress, [0.05, 0.35], [1, 0]);
  const copyY = useTransform(progress, [0.05, 0.35], [0, -16]);
  const copyScale = useTransform(progress, [0.05, 0.35], [1, 0.985]);
  const copyPointer = useTransform(copyOpacity, (v) => (v > 0.1 ? "auto" : "none"));

  const filmOpacity = useTransform(progress, [0.15, 0.98], [1, 0]);
  /* The wash: light takes the image before it goes.
     This used to animate `filter: saturate() brightness() blur()` across the
     scroll. Animating a filter — blur above all — forces the compositor to
     re-rasterise a FULL-SCREEN PLAYING VIDEO on every scroll frame, which is
     the most expensive thing that can happen while someone is scrolling. Worse,
     it was nearly invisible: the same scroll range fades this layer to nothing,
     so the blur was paid for on pixels already dissolving.
     A warm veil whose OPACITY ramps gives the same "light takes it" reading and
     is compositor-only — effectively free. */
  const washOpacity = useTransform(progress, [0.4, 0.9], [0, 0.28]);
  const veilVisibility = useTransform(progress, (p) =>
    p >= 0.99 ? ("hidden" as const) : ("visible" as const),
  );

  /* Focus order must match what the eye can see (WCAG 2.4.3): while the
     veil is still substantially opaque, the page beneath is `inert` so Tab
     cannot land on invisible links; once the copy has faded, IT goes inert
     for the same reason. setState with an unchanged boolean re-renders
     nothing, so this costs one comparison per scroll frame. */
  const [restInert, setRestInert] = useState(true);
  const [copyInert, setCopyInert] = useState(false);
  useMotionValueEvent(progress, "change", (p) => {
    setRestInert(p < 0.55);
    setCopyInert(p > 0.4);
  });

  if (reduced) {
    return (
      <>
        <section className="relative flex min-h-svh items-center overflow-hidden">
          {film}
          <div className="relative z-10 w-full">{copy}</div>
          {cue}
        </section>
        {children}
      </>
    );
  }

  return (
    <>
      {/* The runway: the hero's one-viewport slot in ordinary flow. */}
      <section aria-label="Introduction" className="relative h-svh" />

      {/* The world beneath — counter-translated to stand perfectly still
          while the veil dissolves, then released into natural flow. */}
      <motion.div style={{ y: restY }} inert={restInert}>
        {children}
      </motion.div>

      {/* The veil. */}
      <motion.div
        style={{ opacity: filmOpacity, visibility: veilVisibility }}
        className="pointer-events-none fixed inset-0 z-30"
      >
        <div className="absolute inset-0">
          {film}
          {/* The wash, as a composited veil rather than a filter pass. */}
          <motion.div
            aria-hidden
            style={{ opacity: washOpacity }}
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_40%,rgba(255,244,224,0.9),rgba(232,202,148,0.35)_55%,transparent_100%)]"
          />
        </div>

        <motion.div
          style={{ opacity: copyOpacity, y: copyY, scale: copyScale, pointerEvents: copyPointer }}
          inert={copyInert}
          className="relative z-10 flex h-full w-full items-center will-change-transform"
        >
          {copy}
        </motion.div>

        <motion.div style={{ opacity: cueOpacity }}>{cue}</motion.div>
      </motion.div>
    </>
  );
}
