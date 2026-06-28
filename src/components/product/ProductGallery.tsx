"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useHasFinePointer } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/utils";

/** Large gallery with thumbnail rail and cursor-tracking magnifier zoom. */
export default function ProductGallery({
  images,
  name,
}: {
  images: string[];
  name: string;
}) {
  const [active, setActive] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [origin, setOrigin] = useState({ x: 50, y: 50 });
  const fine = useHasFinePointer();
  const frameRef = useRef<HTMLDivElement>(null);

  const onMove = (e: React.MouseEvent) => {
    if (!fine || !frameRef.current) return;
    const rect = frameRef.current.getBoundingClientRect();
    setOrigin({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
    });
  };

  return (
    <div className="flex flex-col-reverse gap-4 md:flex-row">
      {/* Thumbnails */}
      <div className="flex gap-3 md:flex-col">
        {images.map((src, i) => (
          <button
            key={i}
            onClick={() => setActive(i)}
            aria-label={`View image ${i + 1}`}
            className={cn(
              "relative aspect-[3/4] w-16 shrink-0 overflow-hidden rounded-lg bg-charcoal transition-all md:w-20",
              active === i ? "ring-2 ring-gold" : "opacity-60 hover:opacity-100",
            )}
          >
            <Image src={src} alt="" fill sizes="80px" className="object-cover" />
          </button>
        ))}
      </div>

      {/* Main */}
      <div
        ref={frameRef}
        onMouseEnter={() => setZoom(true)}
        onMouseLeave={() => setZoom(false)}
        onMouseMove={onMove}
        data-cursor={fine ? "Zoom" : ""}
        className="relative aspect-[3/4] flex-1 overflow-hidden rounded-2xl bg-charcoal"
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={active}
            initial={{ opacity: 0, scale: 1.03 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="absolute inset-0"
          >
            <Image
              src={images[active]}
              alt={name}
              fill
              priority
              sizes="(max-width:768px) 100vw, 50vw"
              className={cn(
                "object-cover transition-transform duration-200",
                zoom && fine && "scale-[1.8]",
              )}
              style={
                zoom && fine
                  ? { transformOrigin: `${origin.x}% ${origin.y}%` }
                  : undefined
              }
            />
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
