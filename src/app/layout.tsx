import type { Metadata, Viewport } from "next";
import { Playfair_Display, DM_Sans, Inter } from "next/font/google";
import "./globals.css";
import { SITE } from "@/lib/constants";

import SmoothScrollProvider from "@/components/providers/SmoothScrollProvider";
import VantaBackground from "@/components/providers/VantaBackground";
import CustomCursor from "@/components/providers/CustomCursor";
import ScrollProgress from "@/components/providers/ScrollProgress";
import CinematicIntro from "@/components/intro/CinematicIntro";

import AnnouncementBar from "@/components/layout/AnnouncementBar";
import Navbar from "@/components/layout/Navbar";
import MobileMenu from "@/components/layout/MobileMenu";
import Footer from "@/components/layout/Footer";
import CartDrawer from "@/components/layout/CartDrawer";
import SearchOverlay from "@/components/layout/SearchOverlay";
import FloatingActions from "@/components/layout/FloatingActions";
import QuickView from "@/components/ui/QuickView";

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
        <VantaBackground />
        <ScrollProgress />
        <CustomCursor />

        <SmoothScrollProvider>
          <AnnouncementBar />
          <Navbar />
          <MobileMenu />

          <main className="relative z-10">{children}</main>

          <Footer />
        </SmoothScrollProvider>

        {/* Overlays */}
        <CartDrawer />
        <SearchOverlay />
        <QuickView />
        <FloatingActions />

        {/* Cinematic entry — sits above everything, once per session */}
        <CinematicIntro />
      </body>
    </html>
  );
}
