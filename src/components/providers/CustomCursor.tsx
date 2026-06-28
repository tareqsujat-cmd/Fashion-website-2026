"use client";

import { useEffect, useRef, useState } from "react";
import { useHasFinePointer } from "@/hooks/useMediaQuery";

/**
 * Bespoke two-part cursor: a precise dot and a trailing ring.
 *
 * Both layers are eased every frame with frame-rate-independent exponential
 * smoothing, so the motion feels equally fluid on 60Hz and 120Hz displays.
 * Transforms use translate3d (GPU) and fold the press-scale into the same
 * matrix, and all positional state lives in refs to avoid React re-renders on
 * pointer movement. Disabled on touch / coarse-pointer devices.
 */
export default function CustomCursor() {
  const fine = useHasFinePointer();
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const [label, setLabel] = useState("");
  const [hovering, setHovering] = useState(false);

  // mutable visual state driven by rAF (no re-render)
  const down = useRef(false);
  const visible = useRef(false);

  useEffect(() => {
    if (!fine) return;
    document.documentElement.classList.add("custom-cursor-active");

    const target = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const ring = { x: target.x, y: target.y };
    let ringScale = 1;
    let opacity = 0;
    let last = performance.now();
    let raf = 0;
    let running = false;

    // Higher = snappier. Units are roughly "per second" response rates.
    const RING_SPEED = 16;
    const SCALE_SPEED = 18;

    // Frame-rate-independent lerp factor for a given response speed.
    const factor = (speed: number, dt: number) => 1 - Math.exp(-speed * dt);

    const render = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      const fRing = factor(RING_SPEED, dt);
      const fScale = factor(SCALE_SPEED, dt);

      ring.x += (target.x - ring.x) * fRing;
      ring.y += (target.y - ring.y) * fRing;

      const targetScale = down.current ? 0.78 : 1;
      ringScale += (targetScale - ringScale) * fScale;

      const targetOpacity = visible.current ? 1 : 0;
      opacity += (targetOpacity - opacity) * fRing;

      if (dotRef.current) dotRef.current.style.opacity = `${opacity}`;
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ring.x}px, ${ring.y}px, 0) translate(-50%, -50%) scale(${ringScale})`;
        ringRef.current.style.opacity = `${opacity}`;
      }

      // Self-halt once everything has settled — no permanent rAF tax while the
      // pointer is idle. Any input wakes it again via wake().
      const settled =
        Math.abs(target.x - ring.x) < 0.1 &&
        Math.abs(target.y - ring.y) < 0.1 &&
        Math.abs(targetScale - ringScale) < 0.001 &&
        Math.abs(targetOpacity - opacity) < 0.001;
      if (settled) {
        running = false;
        return;
      }
      raf = requestAnimationFrame(render);
    };

    const wake = () => {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(render);
    };

    // The dot IS the pointer: position it instantly so it stays perfectly
    // aligned with the user's real (hidden) cursor. Only the ring trails.
    const onMove = (e: MouseEvent) => {
      target.x = e.clientX;
      target.y = e.clientY;
      if (!visible.current) {
        // Snap the ring on first appearance to avoid a swoop from the centre.
        ring.x = target.x;
        ring.y = target.y;
        visible.current = true;
      }
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${target.x}px, ${target.y}px, 0) translate(-50%, -50%)`;
      }
      wake();
    };

    const onOver = (e: MouseEvent) => {
      const el = (e.target as HTMLElement)?.closest(
        "a, button, [data-cursor], input, textarea, select",
      ) as HTMLElement | null;
      if (el) {
        setHovering(true);
        setLabel(el.getAttribute("data-cursor") ?? "");
      } else {
        setHovering(false);
        setLabel("");
      }
    };
    const onDown = () => {
      down.current = true;
      wake();
    };
    const onUp = () => {
      down.current = false;
      wake();
    };
    const onLeave = () => {
      visible.current = false;
      wake();
    };
    const onEnter = () => {
      visible.current = true;
      wake();
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("mouseover", onOver, { passive: true });
    window.addEventListener("mousedown", onDown);
    window.addEventListener("mouseup", onUp);
    document.addEventListener("mouseleave", onLeave);
    document.addEventListener("mouseenter", onEnter);

    return () => {
      document.documentElement.classList.remove("custom-cursor-active");
      cancelAnimationFrame(raf);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseover", onOver);
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("mouseup", onUp);
      document.removeEventListener("mouseleave", onLeave);
      document.removeEventListener("mouseenter", onEnter);
    };
  }, [fine]);

  if (!fine) return null;

  return (
    <>
      <div
        ref={dotRef}
        className="pointer-events-none fixed left-0 top-0 z-[9999] h-1.5 w-1.5 rounded-full bg-gold opacity-0 will-change-transform"
      />
      <div
        ref={ringRef}
        className="pointer-events-none fixed left-0 top-0 z-[9998] flex items-center justify-center rounded-full border border-gold/60 opacity-0 will-change-transform transition-[width,height,background-color] duration-300 ease-out"
        style={{
          width: hovering ? 64 : 34,
          height: hovering ? 64 : 34,
          backgroundColor: hovering ? "rgba(200,169,106,0.10)" : "transparent",
        }}
      >
        {label && (
          <span className="font-sans-luxe text-[9px] uppercase tracking-wide-luxe text-gold">
            {label}
          </span>
        )}
      </div>
    </>
  );
}
