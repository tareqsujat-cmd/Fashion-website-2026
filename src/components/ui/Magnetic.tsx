"use client";

import { useRef, type ReactNode } from "react";
import { useHasFinePointer, usePrefersReducedMotion } from "@/hooks/useMediaQuery";

/**
 * Magnetic hover: the child leans a few pixels toward the hand while it is
 * near, and settles back on the house curve when it leaves. Strength is
 * deliberately capped — a button should incline, never chase.
 *
 * Touch devices and reduced motion get a plain passthrough.
 */
export default function Magnetic({
  children,
  strength = 0.22,
  className,
}: {
  children: ReactNode;
  /** Fraction of the pointer's offset from centre applied, clamped to 8px. */
  strength?: number;
  className?: string;
}) {
  const fine = useHasFinePointer();
  const reduced = usePrefersReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const raf = useRef(0);

  if (!fine || reduced) {
    return <div className={className}>{children}</div>;
  }

  const onMove = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = (e.clientX - rect.left - rect.width / 2) * strength;
    const dy = (e.clientY - rect.top - rect.height / 2) * strength;
    const cx = Math.max(-8, Math.min(8, dx));
    const cy = Math.max(-8, Math.min(8, dy));
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      el.style.transition = "transform 0.15s ease-out";
      el.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
    });
  };

  const onLeave = () => {
    const el = ref.current;
    if (!el) return;
    cancelAnimationFrame(raf.current);
    el.style.transition = "transform 0.7s cubic-bezier(0.16, 1, 0.3, 1)";
    el.style.transform = "translate3d(0, 0, 0)";
  };

  return (
    <div
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className={className ? `inline-block ${className}` : "inline-block"}
    >
      {children}
    </div>
  );
}
