"use client";

import { motion } from "motion/react";
import { FiArrowRight } from "react-icons/fi";

/**
 * Premium glassmorphism call-to-action. Frosted blur, hairline white border,
 * brighter fill + lift + glow on hover. Fully keyboard accessible.
 */
export default function ShopButton({ onEnter }: { onEnter: () => void }) {
  return (
    <motion.button
      type="button"
      onClick={onEnter}
      aria-label="Enter the shopping experience"
      whileHover={{ scale: 1.045 }}
      whileTap={{ scale: 0.97 }}
      transition={{ type: "spring", stiffness: 320, damping: 22 }}
      className="group relative inline-flex items-center gap-3 overflow-hidden rounded-full border border-white/40 bg-white/10 px-10 py-4 backdrop-blur-md transition-[background-color,box-shadow] duration-500 hover:bg-white/20 hover:shadow-[0_18px_50px_-12px_rgba(255,255,255,0.35)] focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black md:px-12 md:py-5"
    >
      {/* sweeping sheen */}
      <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
      <span className="relative font-sans-luxe text-xs uppercase tracking-[0.4em] text-white md:text-sm">
        Let&apos;s Shop
      </span>
      <FiArrowRight className="relative text-white transition-transform duration-500 group-hover:translate-x-1" />
    </motion.button>
  );
}
