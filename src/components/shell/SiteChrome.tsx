"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import SmoothScroll from "./SmoothScroll";
import Navbar from "./Navbar";
import Footer from "./Footer";
import CartDrawer from "./CartDrawer";
import MobileMenu from "./MobileMenu";
import SearchOverlay from "./SearchOverlay";
import Atmosphere from "@/components/atmosphere/Atmosphere";
import LuxeCursor from "@/components/cursor/LuxeCursor";

/**
 * Mounts the storefront chrome — navbar, footer, bag drawer, mobile menu and
 * smooth scrolling — everywhere except the task surfaces. /admin and /account
 * are dashboards with their own layouts; boutique chrome there is clutter.
 */
export default function SiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const bare = pathname?.startsWith("/admin") || pathname?.startsWith("/account");

  if (bare) return <>{children}</>;

  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <SmoothScroll />
      <Atmosphere />
      <Navbar />
      <main id="main-content">{children}</main>
      <Footer />
      <CartDrawer />
      <MobileMenu />
      <SearchOverlay />
      <LuxeCursor />
    </>
  );
}
