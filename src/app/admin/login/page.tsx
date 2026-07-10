/**
 * Admin sign-in.
 *
 * Reachable without a session (see ADMIN_PUBLIC in src/proxy.ts). The form is
 * intentionally inert until Phase 1: submitting it requires a live DATABASE_URL
 * and a server action that calls `verifyAdminLogin()` → `createAdminSession()`
 * → sets the `__Host-admin_sess` cookie. Both of those functions exist and are
 * covered by tests; only the wiring is pending.
 *
 * Shipping a form that *looks* functional but silently does nothing would be
 * worse than shipping one that says so.
 */
export default function AdminLoginPage() {
  return (
    <section className="mx-auto max-w-sm">
      <p className="font-sans-luxe text-[11px] uppercase tracking-luxe text-gold">
        Tareq and Co
      </p>
      <h1 className="mt-4 font-display text-3xl text-cream">Admin sign-in</h1>

      <form className="mt-10 flex flex-col gap-4" aria-describedby="admin-login-note">
        <label className="flex flex-col gap-2">
          <span className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
            Email
          </span>
          <input
            type="email"
            name="email"
            autoComplete="username"
            required
            className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-cream placeholder:text-ash focus:border-gold focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-2">
          <span className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
            Password
          </span>
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            required
            className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-cream placeholder:text-ash focus:border-gold focus:outline-none"
          />
        </label>

        <button
          type="submit"
          disabled
          className="mt-2 rounded-full bg-cream py-3 font-sans-luxe text-xs uppercase tracking-wide-luxe text-noir disabled:cursor-not-allowed disabled:opacity-40"
        >
          Sign in
        </button>
      </form>

      <p id="admin-login-note" className="mt-6 text-[11px] leading-relaxed text-ash">
        Sign-in activates once the database is provisioned. A second factor
        (TOTP) is required for every administrator.
      </p>
    </section>
  );
}
