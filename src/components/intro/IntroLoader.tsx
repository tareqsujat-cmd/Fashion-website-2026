"use client";

import { motion } from "motion/react";
import { SITE } from "@/lib/constants";
import BrandLogo from "./BrandLogo";

/**
 * Elegant black loading screen shown before the hero video can play.
 * A thin progress bar fills (driven by the parent's `progress` 0–1) and the
 * whole layer fades out once the cinematic landing is ready — so the user
 * never sees the raw poster image while the video buffers.
 */
export default function IntroLoader({ progress }: { progress: number }) {
  return (
    <motion.div
      key="intro-loader"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black"
    >
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col items-center gap-8"
      >
        <BrandLogo size="sm" />

        <div className="flex flex-col items-center gap-3">
          <div className="h-px w-40 overflow-hidden bg-white/15">
            <motion.div
              className="h-full bg-white"
              style={{ width: `${Math.round(progress * 100)}%` }}
              transition={{ ease: "linear" }}
            />
          </div>
          <span className="font-sans-luxe text-[10px] uppercase tracking-[0.4em] text-white/50">
            Loading the film
          </span>
        </div>
      </motion.div>

      <span className="absolute bottom-8 font-sans-luxe text-[9px] uppercase tracking-[0.35em] text-white/30">
        {SITE.name}
      </span>
    </motion.div>
  );
}
