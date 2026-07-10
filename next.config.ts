import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Using remote placeholder imagery (Lorem Picsum — free, no attribution).
    // Unoptimized keeps the dev experience fast and avoids the optimizer
    // round-trip for purely decorative placeholder art.
    unoptimized: true,
    remotePatterns: [
      { protocol: "https", hostname: "picsum.photos" },
      { protocol: "https", hostname: "fastly.picsum.photos" },
      { protocol: "https", hostname: "images.unsplash.com" },
    ],
  },
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,

  // Baseline production security headers applied to every route. (A strict CSP
  // is intentionally omitted: inline framework styles + the JSON-LD script make
  // it high-risk to ship un-tested — add it report-only first, then enforce.)
  async headers() {
    const securityHeaders = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-DNS-Prefetch-Control", value: "on" },
      {
        key: "Permissions-Policy",
        value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
      },
      {
        key: "Strict-Transport-Security",
        value: "max-age=63072000; includeSubDomains; preload",
      },
    ];
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
