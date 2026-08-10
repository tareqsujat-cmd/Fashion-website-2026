"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { usePrefersReducedMotion } from "@/hooks/useMediaQuery";

/**
 * A lazy, perf-safe cinematic backdrop.
 *
 * The poster paints immediately; the film is fetched ONLY when the section
 * scrolls into view (preload="none" + play() on intersect), and pauses the
 * moment it leaves — so a 4 MB video sitting near the foot of the page costs
 * nothing until the visitor actually reaches it. This is the opposite of the
 * old intro gate, which loaded the film on every page open. Reduced motion
 * gets the still poster only — no video element, no download.
 */
export default function FilmBackdrop({
  poster,
  srcMp4,
  className,
}: {
  poster: string;
  srcMp4: string;
  className?: string;
}) {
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
      { threshold: 0.15 },
    );
    io.observe(video);
    return () => io.disconnect();
  }, [reduced]);

  return (
    <div aria-hidden className={className}>
      <Image src={poster} alt="" fill sizes="100vw" className="object-cover" />
      {!reduced && (
        <video
          ref={ref}
          className="absolute inset-0 h-full w-full object-cover"
          muted
          loop
          playsInline
          preload="none"
          poster={poster}
        >
          <source src={srcMp4} type="video/mp4" />
        </video>
      )}
    </div>
  );
}
