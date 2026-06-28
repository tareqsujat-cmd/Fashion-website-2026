"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { usePathname } from "next/navigation";
import { FiSearch, FiShoppingBag, FiHeart, FiUser, FiMenu } from "react-icons/fi";
import { NAV_ITEMS, SITE, type NavItem } from "@/lib/constants";
import { useCart, useUI, useWishlist } from "@/store/useStore";
import { useMounted } from "@/hooks/useMounted";
import { cn, img } from "@/lib/utils";

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const pathname = usePathname();
  const mounted = useMounted();

  const setSearch = useUI((s) => s.setSearch);
  const setMenu = useUI((s) => s.setMenu);
  const openCart = useCart((s) => s.open);
  const cartCount = useCart((s) => s.lines.reduce((n, l) => n + l.quantity, 0));
  const wishCount = useWishlist((s) => s.ids.length);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const activeItem = NAV_ITEMS.find((i) => i.label === hovered && i.columns);

  return (
    <header
      className="sticky top-0 z-50"
      onMouseLeave={() => setHovered(null)}
    >
      <div
        className={cn(
          "transition-all duration-500",
          scrolled || activeItem
            ? "border-b border-white/8 bg-noir/70 backdrop-blur-xl"
            : "bg-transparent",
        )}
      >
        <nav className="container-luxe flex h-16 items-center justify-between md:h-20">
          {/* Left: mobile menu + desktop links */}
          <div className="flex flex-1 items-center gap-8">
            <button
              onClick={() => setMenu(true)}
              aria-label="Open menu"
              className="text-cream lg:hidden"
            >
              <FiMenu size={22} />
            </button>
            <ul className="hidden items-center gap-7 lg:flex">
              {NAV_ITEMS.map((item) => (
                <li
                  key={item.label}
                  onMouseEnter={() => setHovered(item.label)}
                >
                  <NavTrigger item={item} active={pathname === item.href} />
                </li>
              ))}
            </ul>
          </div>

          {/* Center: logo */}
          <Link
            href="/"
            data-cursor=""
            className="group flex flex-1 justify-center"
            onMouseEnter={() => setHovered(null)}
          >
            <span className="flex flex-col items-center leading-none">
              <span className="font-display text-xl tracking-[0.2em] text-cream transition-colors group-hover:text-gold-soft md:text-2xl">
                {SITE.shortName}
              </span>
              <span className="mt-0.5 font-sans-luxe text-[7px] uppercase tracking-luxe text-gold md:text-[8px]">
                Dhaka · BD
              </span>
            </span>
          </Link>

          {/* Right: actions */}
          <div className="flex flex-1 items-center justify-end gap-4 md:gap-5">
            <button
              onClick={() => setSearch(true)}
              aria-label="Search"
              data-cursor=""
              className="text-cream transition-colors hover:text-gold"
            >
              <FiSearch size={19} />
            </button>
            <Link
              href="/wishlist"
              aria-label="Wishlist"
              data-cursor=""
              className="relative hidden text-cream transition-colors hover:text-gold sm:block"
            >
              <FiHeart size={19} />
              {mounted && wishCount > 0 && <Pip count={wishCount} />}
            </Link>
            <Link
              href="/contact"
              aria-label="Account"
              data-cursor=""
              className="hidden text-cream transition-colors hover:text-gold sm:block"
            >
              <FiUser size={19} />
            </Link>
            <button
              onClick={openCart}
              aria-label="Cart"
              data-cursor=""
              className="relative text-cream transition-colors hover:text-gold"
            >
              <FiShoppingBag size={19} />
              {mounted && cartCount > 0 && <Pip count={cartCount} />}
            </button>
          </div>
        </nav>
      </div>

      {/* Mega menu panel */}
      <AnimatePresence>
        {activeItem && (
          <MegaPanel item={activeItem} onClose={() => setHovered(null)} />
        )}
      </AnimatePresence>
    </header>
  );
}

function NavTrigger({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link
      href={item.href}
      data-cursor=""
      className="group relative py-2 font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-cream/90 transition-colors hover:text-cream"
    >
      {item.label}
      <span
        className={cn(
          "absolute -bottom-0.5 left-0 h-px bg-gold transition-all duration-500",
          active ? "w-full" : "w-0 group-hover:w-full",
        )}
      />
    </Link>
  );
}

function MegaPanel({ item, onClose }: { item: NavItem; onClose: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className="absolute inset-x-0 top-full border-b border-white/8 bg-noir/85 backdrop-blur-2xl"
    >
      <div className="container-luxe grid grid-cols-2 gap-10 py-10 md:grid-cols-4">
        {item.columns?.map((col) => (
          <div key={col.title} className="flex flex-col gap-4">
            <span className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
              {col.title}
            </span>
            <ul className="flex flex-col gap-2.5">
              {col.links.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    onClick={onClose}
                    className="group inline-flex items-center font-display text-lg text-fog transition-colors hover:text-cream"
                  >
                    <span className="relative">
                      {link.label}
                      <span className="absolute -bottom-0.5 left-0 h-px w-0 bg-gold transition-all duration-300 group-hover:w-full" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}

        {item.featured && (
          <Link
            href={item.featured.href}
            onClick={onClose}
            data-cursor="Explore"
            className="group relative col-span-2 overflow-hidden rounded-2xl md:col-span-1"
          >
            <div className="relative aspect-[4/5] w-full">
              <Image
                src={img(item.featured.seed, 600, 750)}
                alt={item.featured.title}
                fill
                sizes="300px"
                className="object-cover transition-transform duration-700 group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-noir via-noir/20 to-transparent" />
            </div>
            <div className="absolute bottom-5 left-5 right-5">
              <span className="font-sans-luxe text-[9px] uppercase tracking-wide-luxe text-gold">
                Featured
              </span>
              <h4 className="font-display text-xl text-cream">
                {item.featured.title}
              </h4>
              <p className="text-xs text-mist">{item.featured.subtitle}</p>
            </div>
          </Link>
        )}
      </div>
    </motion.div>
  );
}

function Pip({ count }: { count: number }) {
  return (
    <motion.span
      key={count}
      initial={{ scale: 0 }}
      animate={{ scale: 1 }}
      className="absolute -right-2 -top-2 grid h-4 min-w-4 place-items-center rounded-full bg-gold px-1 font-sans-luxe text-[9px] font-semibold text-noir"
    >
      {count}
    </motion.span>
  );
}
