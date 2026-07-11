import Link from "next/link";
import { requireAdmin } from "@/server/auth/current";
import { catalogueStats } from "@/server/dal/products";
import { hasPermission, PERMISSIONS } from "@/server/auth/rbac";
import { formatBdt } from "@/lib/money";
import AdminHeader from "./AdminHeader";

/**
 * Overview.
 *
 * Every figure is read live from Postgres. There are deliberately no revenue or
 * conversion tiles: there are no orders yet, and inventing a chart from data
 * that does not exist would be worse than an honest absence.
 */
export default async function AdminHome() {
  const { db, principal } = await requireAdmin();

  const canSeeInventory = hasPermission(principal, PERMISSIONS.INVENTORY_READ);
  const stats = canSeeInventory ? await catalogueStats(db, principal) : null;

  return (
    <>
      <AdminHeader db={db} principal={principal} />

      <h1 className="font-display text-3xl text-cream">Overview</h1>

      {stats ? (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Products" value={String(stats.products)} sub={`${stats.activeProducts} active`} />
            <Stat label="Variants" value={String(stats.variants)} sub="each with a SKU" />
            <Stat label="Units in stock" value={stats.unitsOnHand.toLocaleString("en-BD")} sub={`${stats.unitsReserved} reserved`} />
            <Stat label="Stock value" value={formatBdt(stats.stockValueMinor)} sub="at retail" />
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Stat
              label="Low stock"
              value={String(stats.lowStockVariants)}
              sub="variants at or below safety level"
              tone={stats.lowStockVariants > 0 ? "warn" : "ok"}
            />
            <Stat
              label="Out of stock"
              value={String(stats.outOfStockVariants)}
              sub="variants unavailable to sell"
              tone={stats.outOfStockVariants > 0 ? "warn" : "ok"}
            />
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/admin/products"
              className="rounded-full bg-cream px-6 py-2.5 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-noir transition-colors hover:bg-gold"
            >
              Manage products
            </Link>
            <Link
              href="/admin/inventory"
              className="rounded-full border border-white/20 px-6 py-2.5 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-cream transition-colors hover:bg-white/5"
            >
              Inventory
            </Link>
          </div>
        </>
      ) : (
        <p className="mt-6 text-sm text-mist">
          Your role does not include inventory access.
        </p>
      )}

      <section className="mt-14 rounded-2xl border border-white/10 bg-white/[0.03] p-7">
        <h2 className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
          Not yet built
        </h2>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-mist">
          Orders, revenue and conversion are absent because no order can be
          placed yet — checkout does not exist. Rather than show a chart built
          from nothing, this space stays empty until it can tell the truth.
        </p>
      </section>
    </>
  );
}

function Stat({
  label,
  value,
  sub,
  tone = "ok",
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "ok" | "warn";
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
      <p className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
        {label}
      </p>
      <p
        className={`mt-3 font-display text-3xl ${
          tone === "warn" ? "text-bordeaux-soft" : "text-cream"
        }`}
      >
        {value}
      </p>
      {sub && <p className="mt-1 text-[11px] text-mist">{sub}</p>}
    </div>
  );
}
