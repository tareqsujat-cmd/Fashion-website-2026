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

/** Mirrors DEV_AUTH_BYPASS in src/server/auth/current.ts — see that file. */
const DEV_AUTH_BYPASS =
  process.env.NODE_ENV !== "production" && process.env.ADMIN_AUTH_BYPASS === "1";

export default function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="min-h-screen bg-noir text-cream">
      {DEV_AUTH_BYPASS && (
        <div
          role="alert"
          className="sticky top-0 z-50 flex flex-wrap items-center justify-center gap-x-2 bg-bordeaux px-4 py-2 text-center font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-cream"
        >
          <span aria-hidden>⚠</span>
          <span>Admin login is bypassed (development only)</span>
          <span className="text-bordeaux-soft">
            — unset ADMIN_AUTH_BYPASS in .env.local before launch
          </span>
        </div>
      )}
      <main id="admin-main" className="mx-auto max-w-7xl px-6 py-10 md:px-10">
        {children}
      </main>
    </div>
  );
}
