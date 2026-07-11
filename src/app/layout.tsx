import type { Metadata, Viewport } from "next";
import { Playfair_Display, DM_Sans, Inter } from "next/font/google";
import "./globals.css";
import { SITE } from "@/lib/constants";

import AtmosphereBackground from "@/components/backgrounds/AtmosphereBackground";
import StorefrontShell from "@/components/layout/StorefrontShell";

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
        {/* StorefrontShell decides whether this route gets the storefront chrome
            (nav, footer, intro film, audio dock) or is rendered bare, as /admin
            must be. The decision is made client-side with usePathname(): reading
            request headers here instead would opt the whole app into dynamic
            rendering and destroy static generation for every storefront route.

            AtmosphereBackground is a Server Component, so it is rendered here
            and passed down — a client component cannot import one. */}
        <StorefrontShell backdrop={<AtmosphereBackground />}>
          {children}
        </StorefrontShell>
      </body>
    </html>
  );
}
