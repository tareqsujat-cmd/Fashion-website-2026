import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Proxy — Next 16's replacement for `middleware.ts` (that convention is
 * deprecated; the exported function must be named `proxy`).
 *
 * ─── This is NOT a security boundary. ───────────────────────────────────────
 * It performs a *coarse* check: "is there a session cookie at all?" and
 * redirects if not. It deliberately does no database lookup and no permission
 * check, because Next's own docs state the proxy runs separately from render
 * code and may be deployed to a CDN edge, where it must not rely on shared
 * modules.
 *
 * Real authorisation happens in the data-access layer via `requirePermission()`
 * on every call. A forged cookie gets past this file and is then rejected by
 * `resolveAdminPrincipal()`, which returns `null` for any token whose SHA-256
 * digest is not a live session row. Hiding a route is not access control.
 * ────────────────────────────────────────────────────────────────────────────
 */

/**
 * Must match src/server/auth/session.ts exactly. The `__Host-` prefix requires
 * Secure, which requires HTTPS — so it is dropped on http://localhost, or the
 * browser would silently discard the cookie and this proxy would redirect for
 * ever. Duplicated rather than imported because the proxy may be deployed to a
 * CDN edge, where Next's docs warn against relying on shared modules.
 */
const IS_PROD = process.env.NODE_ENV === "production";
const ADMIN_COOKIE = IS_PROD ? "__Host-admin_sess" : "admin_sess";
const CUSTOMER_COOKIE = IS_PROD ? "__Host-cust_sess" : "cust_sess";

/**
 * TEMPORARY dev bypass of the admin login (2026-07-24, owner's request). Armed
 * only outside production AND with the explicit flag, so it cannot ship. The
 * render-side gate (`requireAdmin`) honours the same flag. REMOVE before launch.
 */
const DEV_AUTH_BYPASS = !IS_PROD && process.env.ADMIN_AUTH_BYPASS === "1";

/** Paths under /admin that must remain reachable without a session. */
const ADMIN_PUBLIC = ["/admin/login"];

function buildAdminCsp(nonce: string, isDev: boolean): string {
  // Strict, nonce-based. Only possible because /admin is dynamically rendered.
  // The storefront cannot use a nonce without losing static generation, so it
  // gets a separate, report-only policy in next.config.ts.
  return [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    // Tailwind and React inline style attributes require 'unsafe-inline' for
    // styles. This is far less dangerous than for scripts: style injection
    // cannot execute code, and a nonce would break `style={{...}}` props.
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' blob: data: https:`,
    `font-src 'self' data:`,
    `connect-src 'self'`,
    `object-src 'none'`,
    `base-uri 'none'`,
    `form-action 'self'`,
    `frame-ancestors 'none'`,
    `upgrade-insecure-requests`,
  ].join("; ");
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  /* ── Customer account area ── */
  if (pathname.startsWith("/account")) {
    // The login page itself must stay reachable without a session — otherwise the
    // redirect-to-login loops forever on the very page it points at.
    const isLogin = pathname === "/account/login" || pathname.startsWith("/account/login/");
    if (!isLogin && !request.cookies.has(CUSTOMER_COOKIE)) {
      const url = new URL("/account/login", request.url);
      url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  /* ── Admin portal ── */
  if (pathname.startsWith("/admin")) {
    const isPublic = ADMIN_PUBLIC.some(
      (p) => pathname === p || pathname.startsWith(`${p}/`),
    );

    if (!isPublic && !DEV_AUTH_BYPASS && !request.cookies.has(ADMIN_COOKIE)) {
      const url = new URL("/admin/login", request.url);
      // Only ever a same-origin path, never a full URL — an attacker must not
      // be able to turn the login redirect into an open redirect.
      url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }

    const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
    const csp = buildAdminCsp(nonce, process.env.NODE_ENV === "development");

    // Next extracts the nonce from the request's CSP header and applies it to
    // its own framework scripts automatically.
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-nonce", nonce);
    requestHeaders.set("Content-Security-Policy", csp);

    const response = NextResponse.next({ request: { headers: requestHeaders } });
    response.headers.set("Content-Security-Policy", csp);
    // The admin portal must never be indexed, cached, or framed.
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("Cache-Control", "no-store, private");
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/account/:path*"],
};
