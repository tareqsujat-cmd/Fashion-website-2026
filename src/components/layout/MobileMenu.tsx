"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { HiXMark, HiChevronDown } from "react-icons/hi2";
import { NAV_ITEMS, SOCIALS, SITE } from "@/lib/constants";
import { useUI } from "@/store/useStore";
import { cn } from "@/lib/utils";

export default function MobileMenu() {
  const open = useUI((s) => s.menuOpen);
  const setMenu = useUI((s) => s.setMenu);
  const [expanded, setExpanded] = useState<string | null>("Shop");

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[110] lg:hidden"
        >
          <div
            className="absolute inset-0 bg-noir/70 backdrop-blur-sm"
            onClick={() => setMenu(false)}
          />
          <motion.div
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="absolute left-0 top-0 flex h-full w-[88%] max-w-sm flex-col border-r border-white/10 bg-ink"
          >
            <div className="flex items-center justify-between border-b border-white/8 px-6 py-5">
              <span className="font-display text-xl tracking-[0.2em] text-cream">
                {SITE.shortName}
              </span>
              <button
                onClick={() => setMenu(false)}
                aria-label="Close menu"
                className="text-cream"
              >
                <HiXMark size={24} />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-6 py-6">
              <ul className="flex flex-col gap-1">
                {NAV_ITEMS.map((item) => (
                  <li key={item.label} className="border-b border-white/6">
                    {item.columns ? (
                      <>
                        <button
                          onClick={() =>
                            setExpanded((e) =>
                              e === item.label ? null : item.label,
                            )
                          }
                          className="flex w-full items-center justify-between py-4 font-display text-2xl text-cream"
                        >
                          {item.label}
                          <HiChevronDown
                            className={cn(
                              "text-gold transition-transform",
                              expanded === item.label && "rotate-180",
                            )}
                          />
                        </button>
                        <AnimatePresence initial={false}>
                          {expanded === item.label && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: "auto", opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              className="overflow-hidden"
                            >
                              <div className="flex flex-col gap-4 pb-5">
                                {item.columns.map((col) => (
                                  <div key={col.title}>
                                    <span className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
                                      {col.title}
                                    </span>
                                    <ul className="mt-2 flex flex-col gap-1.5">
                                      {col.links.map((l) => (
                                        <li key={l.label}>
                                          <Link
                                            href={l.href}
                                            onClick={() => setMenu(false)}
                                            className="text-sm text-fog hover:text-cream"
                                          >
                                            {l.label}
                                          </Link>
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                ))}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </>
                    ) : (
                      <Link
                        href={item.href}
                        onClick={() => setMenu(false)}
                        className="block py-4 font-display text-2xl text-cream"
                      >
                        {item.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>

            <div className="border-t border-white/8 px-6 py-5 pb-safe">
              <div className="flex gap-4">
                {SOCIALS.map((s) => (
                  <a
                    key={s.label}
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-mist hover:text-gold"
                  >
                    {s.label}
                  </a>
                ))}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
