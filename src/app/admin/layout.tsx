import type { Metadata } from "next";

/**
 * Admin portal shell.
 *
 * `force-dynamic` is not a performance oversight — it is required. The portal
 * is authenticated and per-user, must never be cached or prerendered, and the
 * nonce-based CSP set in `src/proxy.ts` only works under dynamic rendering.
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
      <main id="admin-main" className="mx-auto max-w-5xl px-6 py-16">
        {children}
      </main>
    </div>
  );
}
