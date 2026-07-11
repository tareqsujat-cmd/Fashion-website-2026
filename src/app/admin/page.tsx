import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import { adminUsers } from "@/server/db/schema";
import { resolveAdminPrincipal } from "@/server/auth/principal";
import { ADMIN_COOKIE } from "@/server/auth/session";
import { logoutAction } from "./login/actions";

/**
 * Admin landing page.
 *
 * This is where authorisation is genuinely enforced. `src/proxy.ts` only
 * checked that *a cookie exists* — it does no database lookup by design. Here
 * the token is resolved against the sessions table: a forged, expired, revoked
 * or suspended-account cookie yields `null` and is bounced straight back out.
 *
 * Every future admin page and query repeats this, via the data-access layer.
 * Passing the proxy is not, and must never be, sufficient.
 */
export default async function AdminHome() {
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value;

  const db = getDb();
  const principal = await resolveAdminPrincipal(db, token);

  // redirect() throws, so it must sit outside any try/catch.
  if (!principal) redirect("/admin/login");

  const rows = await db
    .select({ email: adminUsers.email, name: adminUsers.name })
    .from(adminUsers)
    .where(eq(adminUsers.id, principal.adminUserId))
    .limit(1);

  const me = rows[0];
  const permissions = [...principal.permissions].sort();

  return (
    <section>
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div>
          <p className="font-sans-luxe text-[11px] uppercase tracking-luxe text-gold">
            Command Centre
          </p>
          <h1 className="mt-4 font-display text-4xl text-cream">
            {me?.name ?? "Administrator"}
          </h1>
          <p className="mt-2 text-sm text-mist">{me?.email}</p>
        </div>

        <form action={logoutAction}>
          <button
            type="submit"
            className="rounded-full border border-white/20 px-6 py-2.5 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-cream transition-colors hover:bg-cream hover:text-noir"
          >
            Sign out
          </button>
        </form>
      </div>

      <div className="mt-12 rounded-2xl border border-white/10 bg-white/[0.03] p-7">
        <h2 className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
          Your permissions ({permissions.length})
        </h2>
        <ul className="mt-5 flex flex-wrap gap-2">
          {permissions.map((p) => (
            <li
              key={p}
              className="rounded-full border border-white/10 bg-white/5 px-3 py-1 font-mono text-[10px] text-fog"
            >
              {p}
            </li>
          ))}
        </ul>
        <p className="mt-6 text-[11px] leading-relaxed text-ash">
          Loaded from the database on this request — not from your session
          cookie. Revoking a role therefore takes effect on your next page load,
          not whenever the cookie happens to expire.
        </p>
      </div>

      <p className="mt-10 max-w-xl text-sm leading-relaxed text-mist">
        Foundation complete. Orders, inventory, products and analytics arrive in
        later phases — each one gated by the permissions listed above.
      </p>
    </section>
  );
}
