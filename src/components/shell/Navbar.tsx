"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  PiHandbagSimpleLight,
  PiListLight,
  PiMagnifyingGlassLight,
  PiUserLight,
} from "react-icons/pi";
import { NAV_ITEMS, SITE } from "@/lib/constants";
import { useCart, useUI } from "@/store/useStore";
import { useMounted } from "@/hooks/useMounted";
import { cn } from "@/lib/utils";

/**
 * The house navigation.
 *
 * A fixed bar that rides transparent over the hero film and condenses onto a
 * walnut-glass plate once the page scrolls (the plate is a sibling layer, so
 * the labels never repaint during the transition — see .nav-plate).
 *
 * The dropdown is CSS-driven (group-hover + focus-within): zero JS on the
 * hover path, keyboard reachable by tabbing into the trigger.
 */

/** Scroll position past which the plate goes solid. */
const SOLID_AT = 24;

export default function Navbar() {
  const [solid, setSolid] = useState(false);
  const pathname = usePathname();
  const mounted = useMounted();
  const count = useCart((s) => s.lines.reduce((n, l) => n + l.quantity, 0));
  const openCart = useCart((s) => s.open);
  const setMenu = useUI((s) => s.setMenu);
  const setSearch = useUI((s) => s.setSearch);
  const ticking = useRef(false);

  useEffect(() => {
    const onScroll = () => {
      if (ticking.current) return;
      ticking.current = true;
      requestAnimationFrame(() => {
        setSolid(window.scrollY > SOLID_AT);
        ticking.current = false;
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className="fixed inset-x-0 top-0 z-[100]">
      <div className="nav-plate" data-solid={solid} />

      <nav
        aria-label="Primary"
        className="nav-ink container-luxe relative flex h-20 items-center justify-between md:h-24"
      >
        {/* Wordmark */}
        <Link
          href="/"
          className="group flex flex-col leading-none"
          aria-label="Tareq and Co — home"
        >
          <span className="font-display text-[22px] font-medium tracking-[0.14em] text-cream transition-colors duration-500 group-hover:text-gold-soft md:text-[24px]">
            TAREQ&nbsp;&amp;&nbsp;CO
          </span>
          <span className="mt-1.5 font-sans-luxe text-[8px] uppercase tracking-luxe text-gold">
            {SITE.tagline}
          </span>
        </Link>

        {/* Desktop links */}
        <ul className="hidden items-center gap-9 lg:flex">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href !== "/" && pathname?.startsWith(item.href.split("?")[0] ?? "");
            return (
              <li key={item.label} className="group relative">
                <Link
                  href={item.href}
                  data-active={active || undefined}
                  className="nav-link relative block py-2 font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-fog transition-colors duration-500 hover:text-cream"
                >
                  {item.label}
                  <span className="nav-underline absolute inset-x-0 -bottom-0.5 block h-px bg-gold" />
                </Link>

                {/* Dropdown */}
                {item.columns && (
                  <div
                    className={cn(
                      "invisible absolute left-1/2 top-full z-50 -translate-x-1/2 translate-y-3 pt-4 opacity-0",
                      "transition-all duration-500 [transition-timing-function:var(--ease-luxe)]",
                      "group-hover:visible group-hover:translate-y-0 group-hover:opacity-100",
                      "group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100",
                    )}
                  >
                    <div className="frost grain relative flex gap-12 rounded-2xl px-12 py-10 shadow-luxe">
                      {item.columns.map((col) => (
                        <div key={col.title} className="min-w-36">
                          <p className="font-sans-luxe text-[9px] uppercase tracking-luxe text-gold">
                            {col.title}
                          </p>
                          <div aria-hidden className="gold-rule mt-3 w-10" />
                          <ul className="mt-5 space-y-3">
                            {col.links.map((l) => (
                              <li key={l.label}>
                                <Link
                                  href={l.href}
                                  className="whitespace-nowrap font-display text-[17px] font-light text-fog transition-colors duration-300 hover:text-gold-soft"
                                >
                                  {l.label}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                      {item.featured && (
                        <Link
                          href={item.featured.href}
                          className="group/feat relative block w-56 overflow-hidden rounded-xl"
                        >
                          <Image
                            src="/lookbook/9.1.avif"
                            alt=""
                            width={448}
                            height={560}
                            className="h-full w-full object-cover transition-transform duration-700 [transition-timing-function:var(--ease-luxe)] group-hover/feat:scale-105"
                          />
                          <span className="absolute inset-0 bg-gradient-to-t from-scrim/90 via-scrim/20 to-transparent" />
                          <span className="absolute inset-x-0 bottom-0 p-5">
                            <span className="block font-sans-luxe text-[8px] uppercase tracking-luxe text-gold-soft">
                              Featured
                            </span>
                            <span className="mt-1.5 block font-display text-lg font-light text-ivory">
                              {item.featured.title}
                            </span>
                          </span>
                        </Link>
                      )}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {/* Actions */}
        <div className="flex items-center gap-2 md:gap-3">
          <button
            type="button"
            onClick={() => setSearch(true)}
            aria-label="Search the collection"
            className="rounded-full p-2.5 text-fog transition-colors duration-300 hover:text-gold-soft"
          >
            <PiMagnifyingGlassLight className="h-[22px] w-[22px]" />
          </button>
          <Link
            href="/account"
            aria-label="Your account"
            className="rounded-full p-2.5 text-fog transition-colors duration-300 hover:text-gold-soft"
          >
            <PiUserLight className="h-[22px] w-[22px]" />
          </Link>

          <button
            type="button"
            onClick={openCart}
            aria-label={`Open shopping bag${mounted && count > 0 ? ` (${count} items)` : ""}`}
            className="relative rounded-full p-2.5 text-fog transition-colors duration-300 hover:text-gold-soft"
          >
            <PiHandbagSimpleLight className="h-[22px] w-[22px]" />
            {mounted && count > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-gold px-1 font-sans-luxe text-[9px] font-semibold text-navy-deep">
                {count}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMenu(true)}
            aria-label="Open menu"
            className="rounded-full p-2.5 text-fog transition-colors duration-300 hover:text-gold-soft lg:hidden"
          >
            <PiListLight className="h-6 w-6" />
          </button>
        </div>
      </nav>
    </header>
  );
}
