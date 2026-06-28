"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { SITE } from "@/lib/constants";

/**
 * Luxury intro curtain shown once per session. Counts up a refined percentage,
 * reveals the house wordmark, then lifts away with a panel wipe.
 */
export default function LoadingScreen() {
  const [done, setDone] = useState(false);
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (sessionStorage.getItem("mn-intro-seen")) {
      // Skip the intro if already shown this session (external state sync).
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDone(true);
      return;
    }
    const start = performance.now();
    const duration = 2000;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min((t - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setCount(Math.round(eased * 100));
      if (p < 1) raf = requestAnimationFrame(tick);
      else {
        sessionStorage.setItem("mn-intro-seen", "1");
        setTimeout(() => setDone(true), 450);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <AnimatePresence>
      {!done && (
        <motion.div
          className="fixed inset-0 z-[10000] flex flex-col items-center justify-center bg-noir"
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        >
          {/* wipe panels */}
          <motion.div
            className="absolute inset-x-0 top-0 z-10 bg-ink"
            initial={{ height: "50%" }}
            exit={{ height: 0 }}
            transition={{ duration: 0.8, ease: [0.85, 0, 0.15, 1] }}
          />
          <motion.div
            className="absolute inset-x-0 bottom-0 z-10 bg-ink"
            initial={{ height: "50%" }}
            exit={{ height: 0 }}
            transition={{ duration: 0.8, ease: [0.85, 0, 0.15, 1] }}
          />

          <div className="relative z-20 flex flex-col items-center gap-6">
            <motion.span
              initial={{ opacity: 0, letterSpacing: "0.1em" }}
              animate={{ opacity: 1, letterSpacing: "0.35em" }}
              transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
              className="font-display text-3xl text-cream md:text-5xl"
            >
              {SITE.name.toUpperCase()}
            </motion.span>
            <motion.span
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.6 }}
              transition={{ delay: 0.3 }}
              className="font-sans-luxe text-[10px] uppercase tracking-luxe text-mist"
            >
              {SITE.tagline}
            </motion.span>
            <div className="mt-6 h-px w-48 overflow-hidden bg-white/10">
              <motion.div
                className="h-full bg-gold"
                initial={{ width: 0 }}
                animate={{ width: `${count}%` }}
              />
            </div>
            <span className="font-sans-luxe text-xs tabular-nums text-fog">
              {count}%
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
