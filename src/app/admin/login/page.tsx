import LoginForm from "./LoginForm";

/**
 * Admin sign-in. Reachable without a session (see ADMIN_PUBLIC in src/proxy.ts).
 *
 * The page itself is a Server Component; only the form is a client component,
 * so no authentication logic is shipped to the browser.
 */
export default function AdminLoginPage() {
  return (
    <section className="mx-auto max-w-sm">
      <p className="font-sans-luxe text-[11px] uppercase tracking-luxe text-gold">
        Tareq and Co
      </p>
      <h1 className="mt-4 font-display text-3xl text-cream">Admin sign-in</h1>
      <p className="mt-3 text-[11px] leading-relaxed text-ash">
        Authorised personnel only. Every sign-in attempt is recorded.
      </p>

      <LoginForm />
    </section>
  );
}
