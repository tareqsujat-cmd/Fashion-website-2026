"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { PiXLight } from "react-icons/pi";
import { NAV_ITEMS, SOCIALS } from "@/lib/constants";
import { useUI } from "@/store/useStore";
import { pageLenis } from "@/lib/lenis";
import { useFocusTrap } from "@/hooks/useFocusTrap";

const ease = [0.16, 1, 0.3, 1] as const;

/**
 * Full-screen walnut menu for touch devices: five oversized serif links,
 * staggered in like a page of a lookbook turning. Scroll is locked while
 * open; Escape closes.
 */
export default function MobileMenu() {
  const open = useUI((s) => s.menuOpen);
  const setMenu = useUI((s) => s.setMenu);
  const panelRef = useRef<HTMLDivElement>(null);
  useFocusTrap(panelRef, open);

  useEffect(() => {
    if (!open) return;
    document.documentElement.style.overflow = "hidden";
    pageLenis()?.stop();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.style.overflow = "";
      pageLenis()?.start();
      window.removeEventListener("keydown", onKey);
    };
  }, [open, setMenu]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5, ease }}
          className="wood-sheen grain fixed inset-0 z-[150] flex flex-col overflow-y-auto"
        >
          <div className="container-luxe flex h-20 items-center justify-between">
            <span className="font-display text-[22px] font-medium tracking-[0.14em] text-cream">
              TAREQ&nbsp;&amp;&nbsp;CO
            </span>
            <button
              type="button"
              onClick={() => setMenu(false)}
              aria-label="Close menu"
              className="rounded-full p-2.5 text-fog transition-colors hover:text-gold-soft"
            >
              <PiXLight className="h-7 w-7" />
            </button>
          </div>

          <nav aria-label="Mobile" className="container-luxe flex flex-1 flex-col justify-center py-10">
            <ul className="space-y-2">
              {NAV_ITEMS.map((item, i) => (
                <motion.li
                  key={item.label}
                  initial={{ opacity: 0, y: 26 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.7, delay: 0.1 + i * 0.06, ease }}
                >
                  <Link
                    href={item.href}
                    onClick={() => setMenu(false)}
                    className="group flex items-baseline gap-4 py-2"
                  >
                    <span className="font-sans-luxe text-[10px] tracking-luxe text-gold">
                      0{i + 1}
                    </span>
                    <span className="font-display text-4xl font-light text-cream transition-colors duration-300 group-hover:text-gold-soft">
                      {item.label}
                    </span>
                  </Link>
                </motion.li>
              ))}
            </ul>
          </nav>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.5 }}
            className="container-luxe pb-safe flex items-center justify-between border-t border-cream/10 py-6"
          >
            <Link
              href="/account"
              onClick={() => setMenu(false)}
              className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-mist transition-colors hover:text-cream"
            >
              Account
            </Link>
            <div className="flex gap-6">
              {SOCIALS.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noreferrer"
                  className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-mist transition-colors hover:text-gold-soft"
                >
                  {s.label}
                </a>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
