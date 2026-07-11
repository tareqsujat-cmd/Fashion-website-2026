import type { Metadata } from "next";

/**
 * Admin portal shell.
 *
 * `force-dynamic` is not an oversight. The portal is authenticated and per-user:
 * it must never be prerendered or cached, and the nonce-based CSP set in
 * src/proxy.ts only works under dynamic rendering.
 *
 * The storefront chrome (nav, footer, intro film, audio dock) is suppressed by
 * StorefrontShell in the root layout, which checks the pathname client-side.
 */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false, nocache: true },
};

export default function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="min-h-screen bg-noir text-cream">
      <main id="admin-main" className="mx-auto max-w-7xl px-6 py-10 md:px-10">
        {children}
      </main>
    </div>
  );
}
