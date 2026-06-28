"use client";

import Image from "next/image";
import { useRef, useState, useCallback } from "react";
import { cn } from "@/lib/utils";

/** Draggable before/after image comparison slider. */
export default function BeforeAfter({
  before,
  after,
  beforeLabel = "Sketch",
  afterLabel = "Atelier",
  className,
}: {
  before: string;
  after: string;
  beforeLabel?: string;
  afterLabel?: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState(50);
  const dragging = useRef(false);

  const update = useCallback((clientX: number) => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const p = ((clientX - rect.left) / rect.width) * 100;
    setPos(Math.max(0, Math.min(100, p)));
  }, []);

  return (
    <div
      ref={ref}
      className={cn(
        "relative aspect-[4/3] w-full select-none overflow-hidden rounded-3xl",
        className,
      )}
      onMouseMove={(e) => dragging.current && update(e.clientX)}
      onMouseUp={() => (dragging.current = false)}
      onMouseLeave={() => (dragging.current = false)}
      onTouchMove={(e) => update(e.touches[0].clientX)}
    >
      {/* After (base) */}
      <Image src={after} alt={afterLabel} fill sizes="100vw" className="object-cover" />
      <span className="absolute right-4 top-4 rounded-full glass px-3 py-1 font-sans-luxe text-[9px] uppercase tracking-wide-luxe text-cream">
        {afterLabel}
      </span>

      {/* Before (clipped) */}
      <div
        className="absolute inset-0 overflow-hidden"
        style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
      >
        <Image
          src={before}
          alt={beforeLabel}
          fill
          sizes="100vw"
          className="object-cover grayscale"
        />
        <span className="absolute left-4 top-4 rounded-full glass px-3 py-1 font-sans-luxe text-[9px] uppercase tracking-wide-luxe text-cream">
          {beforeLabel}
        </span>
      </div>

      {/* Handle */}
      <div
        className="absolute inset-y-0 z-10 w-0.5 cursor-ew-resize bg-gold"
        style={{ left: `${pos}%` }}
        onMouseDown={() => (dragging.current = true)}
        onTouchStart={() => (dragging.current = true)}
      >
        <span className="absolute left-1/2 top-1/2 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-gold text-noir shadow-lg">
          ⇆
        </span>
      </div>
    </div>
  );
}
