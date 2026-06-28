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
};

export default nextConfig;
