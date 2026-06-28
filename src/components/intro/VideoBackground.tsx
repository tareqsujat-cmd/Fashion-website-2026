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
            preload="auto"
            poster={poster}
            onCanPlay={onReady}
            onError={() => {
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
