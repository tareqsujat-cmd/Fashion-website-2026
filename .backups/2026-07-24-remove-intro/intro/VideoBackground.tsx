"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import { img } from "@/lib/utils";
import { useHasFinePointer, usePrefersReducedMotion } from "@/hooks/useMediaQuery";

interface VideoBackgroundProps {
  /** Fired when the video is ready, fails, or a safety timeout elapses. */
  onReady: () => void;
}

/**
 * Fullscreen cinematic hero video.
 *
 * - Always covers the viewport via object-cover (never stretches/distorts).
 * - Subtle Ken-Burns zoom + desktop mouse parallax (GPU transforms only).
 * - Resilient: if the file is missing/blocked it falls back to a poster image
 *   and still resolves `onReady` so the experience never stalls.
 */
export default function VideoBackground({ onReady }: VideoBackgroundProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const fine = useHasFinePointer();
  const reduced = usePrefersReducedMotion();
  const [failed, setFailed] = useState(false);
  // Guards the onError handler while we deliberately empty the element below.
  const tearingDown = useRef(false);

  // Mouse parallax (desktop only) — eased motion values, no re-renders.
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 50, damping: 20, mass: 0.6 });
  const sy = useSpring(my, { stiffness: 50, damping: 20, mass: 0.6 });
  const px = useTransform(sx, (v) => v * 16);
  const py = useTransform(sy, (v) => v * 16);

  useEffect(() => {
    // Respect reduced-motion: skip the autoplaying video, show the still poster
    // and release the loader straight away.
    if (reduced) {
      onReady();
      return;
    }
    // Attempt autoplay (some browsers need an explicit play() call).
    videoRef.current?.play().catch(() => {});

    // Safety net: never let a slow/blocked file trap the user on the loader.
    const t = setTimeout(onReady, 2600);
    return () => clearTimeout(t);
  }, [onReady, reduced]);

  // Release media resources the moment the intro unmounts.
  //
  // Visitors typically enter after a couple of seconds, while the file is still
  // streaming. Simply removing the element leaves that fetch in flight (and the
  // decoder + buffered frames resident) until GC, stealing bandwidth from the
  // homepage. Detaching the <source> and calling load() aborts the request and
  // frees the buffers immediately.
  useEffect(() => {
    const v = videoRef.current;
    return () => {
      if (!v) return;
      tearingDown.current = true;
      try {
        v.pause();
        v.querySelectorAll("source").forEach((s) => s.remove());
        v.load(); // aborts the in-flight fetch, empties the buffer
      } catch {
        /* element already detached — nothing to release */
      }
    };
  }, []);

  useEffect(() => {
    if (!fine || reduced) return;
    const onMove = (e: MouseEvent) => {
      mx.set(e.clientX / window.innerWidth - 0.5);
      my.set(e.clientY / window.innerHeight - 0.5);
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, [fine, reduced, mx, my]);

  const poster = img("intro-poster", 1920, 1080);

  return (
    <div className="absolute inset-0 overflow-hidden bg-black">
      <motion.div
        // Scaled past full-bleed so parallax translation never reveals edges.
        style={{ x: reduced ? 0 : px, y: reduced ? 0 : py }}
        initial={{ scale: reduced ? 1.12 : 1.22 }}
        animate={{ scale: 1.12 }}
        transition={{ duration: 8, ease: [0.16, 1, 0.3, 1] }}
        className="absolute inset-0 will-change-transform"
      >
        {failed || reduced ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={poster}
            alt=""
            className="h-full w-full object-cover"
          />
        ) : (
          <video
            ref={videoRef}
            className="h-full w-full object-cover"
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            // No `poster` here on purpose: the opaque IntroLoader covers the
            // video until `canplay`, so the poster is never seen — yet the
            // browser was fetching a 1920×1080 image (~490 KB) *ahead of* the
            // video itself, stealing bandwidth in the critical window. The
            // still is still used for the reduced-motion / failure fallback.
            onCanPlay={onReady}
            onError={() => {
              if (tearingDown.current) return; // deliberate unmount teardown
              setFailed(true);
              onReady();
            }}
          >
            <source src="/assets/videos/hero.mp4" type="video/mp4" />
          </video>
        )}
      </motion.div>
    </div>
  );
}
