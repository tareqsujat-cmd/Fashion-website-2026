"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { HiXMark } from "react-icons/hi2";
import { ANNOUNCEMENTS } from "@/lib/constants";

export default function AnnouncementBar() {
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const t = setInterval(
      () => setIndex((i) => (i + 1) % ANNOUNCEMENTS.length),
      4200,
    );
    return () => clearInterval(t);
  }, []);

  if (!visible) return null;

  return (
    <div className="relative z-[60] flex h-9 items-center justify-center overflow-hidden border-b border-white/8 bg-noir/90 px-10 text-center backdrop-blur">
      <AnimatePresence mode="wait">
        <motion.p
          key={index}
          initial={{ y: 14, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -14, opacity: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-fog md:text-[11px]"
        >
          {ANNOUNCEMENTS[index]}
        </motion.p>
      </AnimatePresence>
      <button
        onClick={() => setVisible(false)}
        aria-label="Dismiss announcement"
        className="absolute right-3 top-1/2 -translate-y-1/2 text-ash transition-colors hover:text-cream"
      >
        <HiXMark size={15} />
      </button>
    </div>
  );
}
