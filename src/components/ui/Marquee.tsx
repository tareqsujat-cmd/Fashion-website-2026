"use client";

import { cn } from "@/lib/utils";

interface MarqueeProps {
  items: string[];
  reverse?: boolean;
  className?: string;
  separator?: string;
}

/** Infinite, GPU-friendly marquee using a duplicated track. */
export default function Marquee({
  items,
  reverse = false,
  className,
  separator = "✦",
}: MarqueeProps) {
  const track = [...items, ...items];
  return (
    <div className={cn("group flex overflow-hidden", className)}>
      <div
        className="flex shrink-0 items-center gap-10 whitespace-nowrap pr-10 will-change-transform group-hover:[animation-play-state:paused]"
        style={{
          animation: `${reverse ? "marquee-reverse" : "marquee"} 38s linear infinite`,
        }}
      >
        {track.map((item, i) => (
          <span key={i} className="flex items-center gap-10">
            <span className="font-display text-2xl text-cream/90 md:text-4xl">
              {item}
            </span>
            <span className="text-gold/70">{separator}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
