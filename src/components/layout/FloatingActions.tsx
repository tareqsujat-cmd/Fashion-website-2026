"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { FiArrowUp, FiMessageCircle } from "react-icons/fi";

/**
 * Bottom-right floating dock: scroll-to-top (appears on scroll) and a contact
 * shortcut. Ambient audio now lives in the dedicated bottom-left AudioPlayer.
 */
export default function FloatingActions() {
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 600);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const toTop = () => {
    const lenis = (window as unknown as { lenis?: { scrollTo: (n: number) => void } })
      .lenis;
    if (lenis) lenis.scrollTo(0);
    else window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div
      className="fixed z-[80] flex flex-col items-end gap-3"
      style={{
        right: "max(1.25rem, env(safe-area-inset-right))",
        bottom: "max(1.25rem, env(safe-area-inset-bottom))",
      }}
    >
      <AnimatePresence>
        {showTop && (
          <motion.button
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            onClick={toTop}
            aria-label="Back to top"
            data-cursor=""
            className="grid h-11 w-11 place-items-center rounded-full glass text-cream transition-colors hover:text-gold"
          >
            <FiArrowUp size={18} />
          </motion.button>
        )}
      </AnimatePresence>

      <Link
        href="/contact"
        data-cursor="Contact"
        aria-label="Contact concierge"
        className="grid h-13 w-13 place-items-center rounded-full bg-gold text-noir shadow-[0_10px_30px_-8px_rgba(200,169,106,0.6)] transition-transform hover:scale-110"
      >
        <FiMessageCircle size={20} />
      </Link>
    </div>
  );
}
