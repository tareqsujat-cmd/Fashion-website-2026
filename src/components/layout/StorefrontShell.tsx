"use client";

import { usePathname } from "next/navigation";

import SmoothScrollProvider from "@/components/providers/SmoothScrollProvider";
import CustomCursor from "@/components/providers/CustomCursor";
import ScrollProgress from "@/components/providers/ScrollProgress";
import DeferredWidgets from "@/components/providers/DeferredWidgets";
import CinematicIntro from "@/components/intro/CinematicIntro";
import AnnouncementBar from "@/components/layout/AnnouncementBar";
import Navbar from "@/components/layout/Navbar";
import MobileMenu from "@/components/layout/MobileMenu";
import Footer from "@/components/layout/Footer";
import CartDrawer from "@/components/layout/CartDrawer";
import FloatingActions from "@/components/layout/FloatingActions";

/**
 * Decides whether a route gets the storefront chrome.
 *
 * The admin portal must not inherit it. Without this gate, /admin renders
 * *underneath* the cinematic intro film, the navbar and the footer — an order
 * queue behind a full-screen "Let's Shop" button.
 *
 * Why `usePathname()` in a client component, rather than reading a header in
 * the root layout? Because calling `headers()` (or any request API) in the root
 * layout opts the ENTIRE application into dynamic rendering: measured, it
 * turned all 12 storefront routes from static `○` to dynamic `ƒ`. A client hook
 * costs nothing — static generation is preserved.
 *
 * The other option Next offers is multiple root layouts via route groups, which
 * would mean deleting the root layout and relocating every storefront route.
 * That is a large, risky move for what is only a presentational boundary.
 *
 * SECURITY: this hides chrome. It grants nothing. Admin authorisation is
 * enforced per request in the page itself, against the sessions table.
 *
 * @param backdrop  Rendered on the server (AtmosphereBackground is a Server
 *                  Component) and passed through as a prop, since a client
 *                  component cannot import one directly.
 */
export default function StorefrontShell({
  backdrop,
  children,
}: {
  backdrop: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  if (pathname?.startsWith("/admin")) {
    // Bare: the admin route group supplies its own shell.
    return <>{children}</>;
  }

  return (
    <>
      {/* First focusable element on every page — lets keyboard and screen
          reader users bypass the announcement bar + nav (WCAG 2.4.1). */}
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      {backdrop}
      <ScrollProgress />
      <CustomCursor />

      <SmoothScrollProvider>
        <AnnouncementBar />
        <Navbar />
        <MobileMenu />

        {/* tabIndex={-1} so the skip link moves focus here, not merely scrolls. */}
        <main
          id="main-content"
          tabIndex={-1}
          className="relative z-10 focus:outline-none"
        >
          {children}
        </main>

        <Footer />
      </SmoothScrollProvider>

      {/* Overlays */}
      <CartDrawer />
      <FloatingActions />

      {/* Non-critical chrome — code-split out of the initial hydration bundle. */}
      <DeferredWidgets />

      {/* Cinematic entry — above everything, once per session. */}
      <CinematicIntro />
    </>
  );
}
