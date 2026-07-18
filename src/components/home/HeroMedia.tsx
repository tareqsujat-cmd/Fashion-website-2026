"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { usePrefersReducedMotion } from "@/hooks/useMediaQuery";

/**
 * The hero film. Poster paints immediately (AVIF, 24 KB); the film fades in
 * over it once it can play. Reduced motion gets the still photograph only —
 * no video element, no download. An IntersectionObserver pauses playback
 * when the hero scrolls away, so the decoder is not running under the
 * whole page.
 */
export default function HeroMedia() {
  const reduced = usePrefersReducedMotion();
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        if (entry.isIntersecting) video.play().catch(() => {});
        else video.pause();
      },
      { threshold: 0.1 },
    );
    io.observe(video);
    return () => io.disconnect();
  }, [reduced]);

  return (
    /* The push-in lives on the WRAPPER so poster and film travel together —
       a locked-off camera dollying forward, not a crossfading zoom. */
    <div aria-hidden className={`absolute inset-0 ${reduced ? "" : "film-push"}`}>
      <Image
        src="/hero/hero-poster.avif"
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover"
      />
      {!reduced && (
        <video
          ref={ref}
          className="absolute inset-0 h-full w-full object-cover"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster="/hero/hero-poster.avif"
        >
          {/* Phones take the 720 encodes (roughly half the bytes); the
              media attribute on video sources is honoured by all current
              engines, and anything older simply falls through to 1080. */}
          <source media="(max-width: 768px)" src="/hero/hero-720.webm" type="video/webm" />
          <source media="(max-width: 768px)" src="/hero/hero-720.mp4" type="video/mp4" />
          <source src="/hero/hero-1080.webm" type="video/webm" />
          <source src="/hero/hero-1080.mp4" type="video/mp4" />
        </video>
      )}
    </div>
  );
}
