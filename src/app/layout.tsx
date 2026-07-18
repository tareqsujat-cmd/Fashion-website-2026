import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import "./globals.css";
import { SITE } from "@/lib/constants";

import IntroGate from "@/components/intro/IntroGate";
import SiteChrome from "@/components/shell/SiteChrome";

/**
 * The house typefaces.
 *
 * Cormorant Garamond — the editorial serif. Set large, light and close, it is
 * the voice of every headline in the building.
 * Manrope — the quiet modern grotesque for body, labels and interface.
 * Two families, self-hosted by next/font; nothing else loads.
 */
const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});
const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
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
  themeColor: "#1B120A",
  width: "device-width",
  initialScale: 1,
  // Content may extend into display cutouts; safe-area padding in
  // globals.css keeps fixed chrome clear of notches and the home indicator.
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${cormorant.variable} ${manrope.variable}`}>
      <body className="min-h-screen bg-noir text-cream">
        <SiteChrome>{children}</SiteChrome>
        <IntroGate />
      </body>
    </html>
  );
}
