"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";

/**
 * The closing veil — the mirror of the hero at the foot of the page.
 *
 * A full-viewport film fixed to the screen that DISSOLVES IN as you scroll down
 * into it and out as you scroll away, so the page opens and closes on the same
 * film. `fixed`, deliberately not `sticky` (sticky pinning failed on this
 * machine — see HeroPin). A one-viewport runway provides the scroll distance;
 * the veil's opacity is driven by how far the runway has travelled through the
 * viewport, using the "end end" offset so the film fades out exactly as the
 * footer arrives (progress reaches 1 when the runway's bottom meets the
 * viewport's bottom), with no bare stretch of page in between and nothing
 * lingering over the footer.
 *
 * The four numbers below were calibrated by eye (2026-08-04) via a temporary
 * `?calib` panel: runway 100svh, fade-in ends at 0.32, holds to 0.82, and is
 * fully gone at 1.
 */
const RUNWAY_SVH = 100;
const IN_END = 0.32;
const HOLD_END = 0.82;
const OUT_END = 1;

export default function ClosingFilm({
  poster,
  srcMp4,
  children,
}: {
  poster: string;
  srcMp4: string;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const runwayRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const { scrollYProgress } = useScroll({
    target: runwayRef,
    offset: ["start end", "end end"],
  });

  const filmOpacity = useTransform(scrollYProgress, [0, IN_END, HOLD_END, OUT_END], [0, 1, 1, 0]);
  const copyOpacity = useTransform(
    scrollYProgress,
    [IN_END * 0.5, IN_END, HOLD_END, HOLD_END + (OUT_END - HOLD_END) * 0.5],
    [0, 1, 1, 0],
  );
  const copyY = useTransform(scrollYProgress, [IN_END * 0.5, IN_END], [24, 0]);
  const visibility = useTransform(scrollYProgress, (p) =>
    p > 0.001 && p < 0.995 ? ("visible" as const) : ("hidden" as const),
  );

  // Play the film only while the veil is on screen — never in the background.
  const [active, setActive] = useState(false);
  useMotionValueEvent(scrollYProgress, "change", (p) => setActive(p > 0.03 && p < 0.98));
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (active) v.play().catch(() => {});
    else v.pause();
  }, [active]);

  const grade = "[filter:saturate(0.94)_brightness(0.9)_contrast(1.02)]";
  const wash =
    "radial-gradient(120% 80% at 50% 50%, transparent 46%, rgba(10,5,2,0.45) 100%)," +
    "linear-gradient(180deg, rgba(10,5,2,0.3) 0%, rgba(10,5,2,0.14) 50%, rgba(10,5,2,0.5) 100%)";

  // Reduced motion: a plain, always-visible still section. No pinning, no video.
  if (reduced) {
    return (
      <section className="cv-auto relative min-h-svh overflow-hidden">
        <Image src={poster} alt="" fill sizes="100vw" className={`object-cover ${grade}`} />
        <div aria-hidden className="absolute inset-0" style={{ background: wash }} />
        <div aria-hidden className="grain pointer-events-none absolute inset-0" />
        <div className="container-luxe relative flex min-h-svh flex-col items-center justify-center text-center">
          {children}
        </div>
      </section>
    );
  }

  return (
    <section
      ref={runwayRef}
      aria-label="The latest drop"
      className="relative"
      style={{ height: `${RUNWAY_SVH}svh` }}
    >
      {/* The veil — fixed to the viewport, dissolving with scroll. */}
      <motion.div
        style={{ opacity: filmOpacity, visibility }}
        className="pointer-events-none fixed inset-0 z-30"
      >
        {/* The film, screen-filling with the hero's slow push-in. */}
        <div className={`film-push absolute inset-0 ${grade}`}>
          <Image src={poster} alt="" fill sizes="100vw" className="object-cover" />
          <video
            ref={videoRef}
            className="absolute inset-0 h-full w-full object-cover"
            muted
            loop
            playsInline
            preload="none"
            poster={poster}
          >
            <source src={srcMp4} type="video/mp4" />
          </video>
        </div>

        <div aria-hidden className="absolute inset-0" style={{ background: wash }} />
        <div aria-hidden className="grain pointer-events-none absolute inset-0" />

        {/* The copy rides the veil and accepts clicks while visible. */}
        <motion.div
          style={{ opacity: copyOpacity, y: copyY }}
          className="container-luxe pointer-events-auto absolute inset-0 flex flex-col items-center justify-center text-center"
        >
          {children}
        </motion.div>
      </motion.div>
    </section>
  );
}
