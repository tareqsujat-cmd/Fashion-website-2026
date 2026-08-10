"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import type { ThemeConfig } from "@/lib/theme";
import type { MusicConfig } from "@/lib/music/config";
import type { Track } from "@/lib/music/types";
import SmoothScroll from "./SmoothScroll";
import Navbar from "./Navbar";
import Footer from "./Footer";
import CartDrawer from "./CartDrawer";
import MobileMenu from "./MobileMenu";
import SearchOverlay from "./SearchOverlay";
import Atmosphere from "@/components/atmosphere/Atmosphere";
import LuxeCursor from "@/components/cursor/LuxeCursor";

/**
 * The molten player is decoration with a WebGL context behind it. It has no
 * business competing with the hero for the main thread, so it is code-split,
 * never server-rendered, and not even requested until the browser goes idle.
 * Its contribution to FCP, LCP and CLS is therefore zero by construction.
 */
const MoltenPlayer = dynamic(() => import("@/components/music/MoltenPlayer"), {
  ssr: false,
});

/**
 * Mounts the storefront chrome — navbar, footer, bag drawer, mobile menu and
 * smooth scrolling — everywhere except the task surfaces. /admin and /account
 * are dashboards with their own layouts; boutique chrome there is clutter.
 */
export default function SiteChrome({
  children,
  theme,
  music,
  tracks,
  startIndex = 0,
}: {
  children: ReactNode;
  theme?: ThemeConfig;
  music?: MusicConfig;
  tracks?: Track[];
  startIndex?: number;
}) {
  const pathname = usePathname();
  const bare = pathname?.startsWith("/admin") || pathname?.startsWith("/account");

  /* Music while someone is entering card details is hostile, and a decoding
     audio element is main-thread work a payment form should not be sharing.
     Leaving the route unmounts the player, which tears the provider down with
     it; the queue position survives in the store for the return trip. */
  const quiet = pathname?.startsWith("/checkout") ?? false;

  /* Deferred to idle so the player never competes with the hero for the main
     thread. When the house is set to open with music the deadline is much
     tighter — a visitor's first click is the one chance to start sound, and a
     player that has not mounted yet cannot take it. */
  const autoplay = music?.autoplay ?? false;
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const deadline = autoplay ? 600 : 3000;
    if (!("requestIdleCallback" in window)) {
      const t = setTimeout(() => setIdle(true), autoplay ? 300 : 1500);
      return () => clearTimeout(t);
    }
    const id = window.requestIdleCallback(() => setIdle(true), { timeout: deadline });
    return () => window.cancelIdleCallback(id);
  }, [autoplay]);

  if (bare) return <>{children}</>;

  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <SmoothScroll />
      <Atmosphere crystal={theme?.crystal} />
      <Navbar />
      <main id="main-content">{children}</main>
      <Footer />
      <CartDrawer />
      <MobileMenu />
      <SearchOverlay />
      <LuxeCursor />
      {idle && !quiet && music?.enabled !== false && (
        <MoltenPlayer tracks={tracks} startIndex={startIndex} config={music} />
      )}
    </>
  );
}
