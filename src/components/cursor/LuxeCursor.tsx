"use client";

import { useEffect, useRef } from "react";
import { useHasFinePointer, usePrefersReducedMotion } from "@/hooks/useMediaQuery";

/**
 * The house cursor: a small gold point that tracks the hand, and a slower
 * ring that follows it like silk — context-aware without being theatrical.
 *
 *   · over links and buttons the ring widens
 *   · over a product plate it becomes a "View" spotlight
 *   · over text fields it disappears and returns the native caret
 *
 * One rAF loop, transform-only, exponential-smoothing trail. Mounted only
 * for fine pointers; never under reduced motion. The native cursor is
 * suppressed via html.luxe-cursor exactly as long as this is alive.
 */
type Mode = "default" | "link" | "view" | "text";

export default function LuxeCursor() {
  const fine = useHasFinePointer();
  const reduced = usePrefersReducedMotion();
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!fine || reduced) return;
    const dot = dotRef.current;
    const ring = ringRef.current;
    if (!dot || !ring) return;

    document.documentElement.classList.add("luxe-cursor");

    let tx = window.innerWidth / 2;
    let ty = window.innerHeight / 2;
    let rx = tx;
    let ry = ty;
    let visible = false;
    let mode: Mode = "default";
    let raf = 0;
    let last = performance.now();

    const setMode = (next: Mode) => {
      if (next === mode) return;
      mode = next;
      ring.dataset.mode = next;
      dot.style.opacity = next === "text" ? "0" : "1";
    };

    const onMove = (e: PointerEvent) => {
      tx = e.clientX;
      ty = e.clientY;
      if (!visible) {
        visible = true;
        rx = tx;
        ry = ty;
        dot.style.opacity = "1";
        ring.style.opacity = "1";
      }
      const el = e.target as Element | null;
      if (!el || !(el instanceof Element)) return setMode("default");
      if (el.closest("input, textarea, select")) return setMode("text");
      const tagged = el.closest("[data-cursor]") as HTMLElement | null;
      if (tagged?.dataset.cursor === "view") return setMode("view");
      if (el.closest("a, button, summary, label, [role='button']")) {
        return setMode("link");
      }
      setMode("default");
    };

    const onLeave = () => {
      visible = false;
      dot.style.opacity = "0";
      ring.style.opacity = "0";
    };

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      // Exponential smoothing — frame-rate independent silk.
      const k = 1 - Math.exp(-dt * 14);
      rx += (tx - rx) * k;
      ry += (ty - ry) * k;
      dot.style.transform = `translate3d(${tx - 3}px, ${ty - 3}px, 0)`;
      ring.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -50%)`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      document.documentElement.classList.remove("luxe-cursor");
    };
  }, [fine, reduced]);

  if (!fine || reduced) return null;

  return (
    <div aria-hidden>
      <div ref={dotRef} className="cursor-dot" style={{ opacity: 0 }} />
      <div ref={ringRef} className="cursor-ring" style={{ opacity: 0 }} data-mode="default">
        <span className="cursor-label">View</span>
      </div>
    </div>
  );
}
