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

  // Baseline production security headers applied to every route.
  //
  // CSP note: the storefront is statically generated, and a nonce-based policy
  // requires *dynamic* rendering (per Next's own CSP guide). Serving 44 static
  // routes dynamically purely to obtain a nonce would be a bad trade, so the
  // storefront ships a deliberately strict **report-only** policy: it blocks
  // nothing, but every violation tells us precisely which inline script must be
  // hashed before we can enforce it.
  //
  // The admin portal is dynamic anyway, so it gets a real, *enforced*,
  // nonce-based CSP in src/proxy.ts.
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

    // Report-only, and only in production: in development Next injects the HMR
    // runtime and eval'd modules, which would drown the console in violations
    // that say nothing about production risk.
    //
    // Scoped to exclude /admin. The admin portal already enforces a strict
    // nonce-based CSP via src/proxy.ts; layering this nonce-less report-only
    // policy on top of it would report violations for admin's own legitimate,
    // correctly-nonced framework scripts — noise that would train us to ignore
    // the reports that matter.
    const reportOnly = [];
    if (process.env.NODE_ENV === "production") {
      reportOnly.push({
        key: "Content-Security-Policy-Report-Only",
        value: [
          "default-src 'self'",
          // No 'unsafe-inline' on purpose — we want the violations.
          "script-src 'self'",
          // Style stays permissive: React `style={{...}}` props and Tailwind's
          // injected styles are inline by nature, and injected CSS cannot
          // execute code.
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' blob: data: https:",
          "media-src 'self'",
          "font-src 'self' data:",
          "connect-src 'self' https:",
          "object-src 'none'",
          "base-uri 'none'",
          "form-action 'self'",
          "frame-ancestors 'self'",
        ].join("; "),
      });
    }

    return [
      { source: "/:path*", headers: securityHeaders },
      // Negative lookahead: everything except /admin and its children.
      { source: "/((?!admin).*)", headers: reportOnly },
    ];
  },
};

export default nextConfig;
