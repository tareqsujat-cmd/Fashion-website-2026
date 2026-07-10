import type { Metadata, Viewport } from "next";
import { Playfair_Display, DM_Sans, Inter } from "next/font/google";
import "./globals.css";
import { SITE } from "@/lib/constants";

import SmoothScrollProvider from "@/components/providers/SmoothScrollProvider";
import AtmosphereBackground from "@/components/backgrounds/AtmosphereBackground";
import CustomCursor from "@/components/providers/CustomCursor";
import ScrollProgress from "@/components/providers/ScrollProgress";
import CinematicIntro from "@/components/intro/CinematicIntro";

import AnnouncementBar from "@/components/layout/AnnouncementBar";
import Navbar from "@/components/layout/Navbar";
import MobileMenu from "@/components/layout/MobileMenu";
import Footer from "@/components/layout/Footer";
import CartDrawer from "@/components/layout/CartDrawer";
import FloatingActions from "@/components/layout/FloatingActions";
import DeferredWidgets from "@/components/providers/DeferredWidgets";

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
  display: "swap",
});
const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dmsans",
  display: "swap",
});
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: `${SITE.name} — ${SITE.tagline}`,
    template: `%s · ${SITE.name}`,
  },
  description: SITE.description,
  keywords: [
    "luxury fashion",
    "designer outerwear",
    "tailoring",
    "cashmere",
    "editorial fashion",
    SITE.name,
  ],
  authors: [{ name: SITE.name }],
  openGraph: {
    title: `${SITE.name} — ${SITE.tagline}`,
    description: SITE.description,
    url: SITE.url,
    siteName: SITE.name,
    locale: SITE.locale,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE.name} — ${SITE.tagline}`,
    description: SITE.description,
  },
  robots: { index: true, follow: true },
  alternates: { canonical: SITE.url },
};

export const viewport: Viewport = {
  themeColor: "#060708",
  width: "device-width",
  initialScale: 1,
  // Allow content to extend into display cutouts; combined with the
  // safe-area padding in globals.css this keeps fixed chrome clear of
  // notches, rounded corners and the home indicator.
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${playfair.variable} ${dmSans.variable} ${inter.variable} antialiased`}
    >
      <body className="min-h-screen bg-noir text-cream">
        {/* First focusable element on every page — lets keyboard and screen
            reader users bypass the announcement bar + nav (WCAG 2.4.1). */}
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>

        {/* CSS atmosphere backdrop — fixed behind every page (incl. home) */}
        <AtmosphereBackground />
        <ScrollProgress />
        <CustomCursor />

        <SmoothScrollProvider>
          <AnnouncementBar />
          <Navbar />
          <MobileMenu />

          {/* tabIndex={-1} so the skip link can move focus here, not just scroll. */}
          <main id="main-content" tabIndex={-1} className="relative z-10 focus:outline-none">
            {children}
          </main>

          <Footer />
        </SmoothScrollProvider>

        {/* Overlays */}
        <CartDrawer />
        <FloatingActions />

        {/* Non-critical chrome — code-split out of the initial hydration bundle
            (audio dock + on-demand overlays). */}
        <DeferredWidgets />

        {/* Cinematic entry — sits above everything, once per session */}
        <CinematicIntro />
      </body>
    </html>
  );
}
