"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { PiMagnifyingGlassPlusLight, PiXLight } from "react-icons/pi";
import { cn } from "@/lib/utils";
import { pageLenis } from "@/lib/lenis";
import { useFocusTrap } from "@/hooks/useFocusTrap";

/**
 * The product gallery: one large editorial plate with a film-strip of
 * alternates. The active plate crossfades — no sliding carousels; a
 * boutique turns a page, it does not scroll a banner.
 *
 * On hover the plate magnifies gently TOWARD the hand (the zoom origin
 * rides two CSS variables, rAF-throttled). Clicking opens the fitting-room
 * mirror: a fullscreen lightbox where a second click leans in to 2.4× at
 * the exact point under the cursor — how a buyer inspects a seam. Escape
 * or the ✕ steps back out. Focus is trapped; scroll is stopped; transform
 * and opacity only.
 */
export default function ProductGallery({
  images,
  name,
}: {
  images: string[];
  name: string;
}) {
  const [active, setActive] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const src = images[active] ?? images[0];
  const plateRef = useRef<HTMLDivElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);
  const raf = useRef(0);
  useFocusTrap(mirrorRef, lightbox);

  useEffect(() => {
    if (!lightbox) return;
    document.documentElement.style.overflow = "hidden";
    pageLenis()?.stop();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setZoomed(false);
        setLightbox(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.style.overflow = "";
      pageLenis()?.start();
      window.removeEventListener("keydown", onKey);
    };
  }, [lightbox]);

  const followZoom = (e: React.PointerEvent, el: HTMLElement | null) => {
    if (e.pointerType !== "mouse" || !el) return;
    const rect = el.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      el.style.setProperty("--zx", `${x.toFixed(1)}%`);
      el.style.setProperty("--zy", `${y.toFixed(1)}%`);
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <button
        type="button"
        onClick={() => setLightbox(true)}
        aria-label={`Open fullscreen view of ${name}`}
        className="group/plate relative block w-full text-left"
      >
        <div
          ref={plateRef}
          onPointerMove={(e) => followZoom(e, plateRef.current)}
          className="zoom-follow relative aspect-[3/4] overflow-hidden rounded-3xl bg-charcoal shadow-card"
        >
          <AnimatePresence initial={false}>
            <motion.div
              key={src}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0"
            >
              {src && (
                <Image
                  src={src}
                  alt={`${name} — view ${active + 1}`}
                  fill
                  priority={active === 0}
                  sizes="(min-width: 1024px) 55vw, 100vw"
                  className="object-cover"
                />
              )}
            </motion.div>
          </AnimatePresence>
          <span className="glass absolute bottom-4 right-4 flex h-10 w-10 items-center justify-center rounded-full text-fog opacity-0 transition-opacity duration-500 group-hover/plate:opacity-100">
            <PiMagnifyingGlassPlusLight aria-hidden className="h-5 w-5" />
          </span>
        </div>
      </button>

      {images.length > 1 && (
        <div className="flex gap-4" role="tablist" aria-label="Product views">
          {images.map((img, i) => (
            <button
              key={img}
              type="button"
              role="tab"
              aria-selected={i === active}
              aria-label={`View ${i + 1}`}
              onClick={() => setActive(i)}
              className={cn(
                "relative aspect-[3/4] w-20 overflow-hidden rounded-xl transition-all duration-300",
                i === active ? "ring-1 ring-gold" : "opacity-55 hover:opacity-90",
              )}
            >
              <Image src={img} alt="" fill sizes="80px" className="object-cover" />
            </button>
          ))}
        </div>
      )}

      {/* The fitting-room mirror */}
      <AnimatePresence>
        {lightbox && (
          <motion.div
            ref={mirrorRef}
            role="dialog"
            aria-modal="true"
            aria-label={`${name} — fullscreen view`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-[180] flex flex-col bg-scrim/96"
          >
            <div className="flex items-center justify-between px-6 py-5">
              <span className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
                {name}
              </span>
              <button
                type="button"
                onClick={() => {
                  setZoomed(false);
                  setLightbox(false);
                }}
                aria-label="Close fullscreen view"
                className="rounded-full p-2.5 text-fog transition-colors hover:text-gold-soft"
              >
                <PiXLight className="h-7 w-7" />
              </button>
            </div>

            <button
              type="button"
              onPointerMove={(e) => followZoom(e, e.currentTarget)}
              onClick={(e) => {
                followZoom(e as unknown as React.PointerEvent, e.currentTarget);
                setZoomed((z) => !z);
              }}
              aria-label={zoomed ? "Step back" : "Lean in"}
              className={cn(
                "relative mx-auto mb-4 w-full max-w-4xl flex-1 overflow-hidden",
                zoomed ? "cursor-zoom-out" : "cursor-zoom-in",
              )}
              style={
                {
                  transformOrigin: "var(--zx, 50%) var(--zy, 50%)",
                } as React.CSSProperties
              }
            >
              {src && (
                <Image
                  src={src}
                  alt={`${name} — inspecting view ${active + 1}`}
                  fill
                  sizes="100vw"
                  className="object-contain transition-transform duration-700 [transition-timing-function:var(--ease-luxe)]"
                  style={{
                    transformOrigin: "var(--zx, 50%) var(--zy, 50%)",
                    transform: zoomed ? "scale(2.4)" : "scale(1)",
                  }}
                />
              )}
            </button>

            {images.length > 1 && (
              <div className="pb-safe flex justify-center gap-3 pb-6">
                {images.map((img, i) => (
                  <button
                    key={img}
                    type="button"
                    aria-label={`View ${i + 1}`}
                    onClick={() => {
                      setActive(i);
                      setZoomed(false);
                    }}
                    className={cn(
                      "relative aspect-[3/4] w-14 overflow-hidden rounded-lg transition-all duration-300",
                      i === active ? "ring-1 ring-gold" : "opacity-50 hover:opacity-90",
                    )}
                  >
                    <Image src={img} alt="" fill sizes="56px" className="object-cover" />
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
