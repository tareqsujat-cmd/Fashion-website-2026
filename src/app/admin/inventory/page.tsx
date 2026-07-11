import Link from "next/link";
import { requireAdmin } from "@/server/auth/current";
import { listStock } from "@/server/dal/inventory";
import { formatBdt } from "@/lib/money";
import AdminHeader from "../AdminHeader";

/**
 * Stock, most urgent first.
 *
 * Guarded by INVENTORY_READ in the data-access layer, so a Marketing Manager
 * who types this URL is rejected there — not merely denied a nav link.
 */
export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ alerts?: string }>;
}) {
  const { db, principal } = await requireAdmin();
  const sp = await searchParams;
  const onlyAlerts = sp.alerts === "1";

  const rows = await listStock(db, principal, { onlyAlerts, limit: 200 });

  return (
    <>
      <AdminHeader db={db} principal={principal} />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-cream">Inventory</h1>
          <p className="mt-2 text-sm text-mist">
            {onlyAlerts
              ? "Variants at or below their safety level."
              : "All variants, lowest availability first."}
          </p>
        </div>

        <div className="flex gap-2">
          <Toggle href="/admin/inventory" active={!onlyAlerts}>
            All stock
          </Toggle>
          <Toggle href="/admin/inventory?alerts=1" active={onlyAlerts}>
            Alerts only
          </Toggle>
        </div>
      </div>

      <div className="mt-8 overflow-x-auto rounded-2xl border border-white/10">
        <table className="w-full min-w-[820px] border-collapse text-left">
          <caption className="sr-only">
            Stock per variant, lowest availability first
          </caption>
          <thead>
            <tr className="border-b border-white/10 bg-white/[0.03]">
              <Th>SKU</Th>
              <Th>Product</Th>
              <Th>Variant</Th>
              <Th className="text-right">Price</Th>
              <Th className="text-right">On hand</Th>
              <Th className="text-right">Reserved</Th>
              <Th className="text-right">Available</Th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-14 text-center text-sm text-mist">
                  {onlyAlerts
                    ? "Nothing is running low. Every variant is above its safety level."
                    : "No stock records."}
                </td>
              </tr>
            )}

            {rows.map((r) => {
              const out = r.available <= 0;
              const low = !out && r.available <= r.safetyStock;
              return (
                <tr
                  key={r.variantId}
                  className="border-b border-white/5 last:border-0 hover:bg-white/[0.03]"
                >
                  <td className="px-5 py-3 font-mono text-xs text-cream">{r.sku}</td>
                  <td className="px-5 py-3">
                    <Link
                      href={`/admin/products/${r.productSlug}`}
                      className="text-sm text-cream hover:text-gold"
                    >
                      {r.productName}
                    </Link>
                  </td>
                  <td className="px-5 py-3">
                    <span className="inline-flex items-center gap-2 text-sm text-mist">
                      <span
                        aria-hidden
                        className="h-3 w-3 rounded-full ring-1 ring-white/20"
                        style={{ backgroundColor: r.colorHex }}
                      />
                      {r.size} · {r.colorName}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-sm text-mist">
                    {formatBdt(r.priceMinor)}
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-sm text-mist">
                    {r.onHand}
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-sm text-mist">
                    {r.reserved}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <span
                      className={`font-mono text-sm ${
                        out ? "text-bordeaux-soft" : low ? "text-gold" : "text-cream"
                      }`}
                    >
                      {r.available}
                    </span>
                    {out && <p className="text-[10px] text-bordeaux-soft">out</p>}
                    {low && <p className="text-[10px] text-gold">low</p>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="mt-6 max-w-2xl text-[11px] leading-relaxed text-ash">
        Reserved stock is claimed at order placement and released on cancellation
        or expiry; on-hand only falls when a parcel actually ships. Neither
        column can be edited yet — stock adjustments arrive with the order
        pipeline, and every one of them will write an audit row.
      </p>
    </>
  );
}

function Toggle({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={`rounded-full px-5 py-2 font-sans-luxe text-[10px] uppercase tracking-wide-luxe transition-colors ${
        active
          ? "bg-cream text-noir"
          : "border border-white/20 text-cream hover:bg-white/5"
      }`}
    >
      {children}
    </Link>
  );
}

function Th({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <th
      scope="col"
      className={`px-5 py-3 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash ${className}`}
    >
      {children}
    </th>
  );
}
