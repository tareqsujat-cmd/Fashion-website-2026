import Link from "next/link";
import { FiAlertTriangle, FiArrowRight } from "react-icons/fi";
import { requireAdmin } from "@/server/auth/current";
import { catalogueStats } from "@/server/dal/products";
import { dashboardStats, topProducts } from "@/server/dal/dashboard";
import { hasPermission, PERMISSIONS } from "@/server/auth/rbac";
import { formatBdt } from "@/lib/money";
import { Card, CardTitle, EmptyState, PageHeader, Stat } from "@/components/dash";
import AdminHeader from "./AdminHeader";

/**
 * Overview.
 *
 * Every figure is read live from Postgres, and every figure is one we can
 * actually stand behind. There is no conversion rate, no traffic tile and no
 * "most viewed product" here because the site has no analytics pipeline — the
 * denominator does not exist, and a number invented from nothing is worse than
 * an honest absence.
 *
 * What replaces them is the set of questions a cash-on-delivery merchant
 * genuinely has: what did we book, what did we actually COLLECT, what is stuck
 * waiting for a phone call, and how much of it is coming back refused.
 */
export default async function AdminHome() {
  const { db, principal } = await requireAdmin();

  const canSeeAnalytics = hasPermission(principal, PERMISSIONS.ANALYTICS_READ);
  const canSeeInventory = hasPermission(principal, PERMISSIONS.INVENTORY_READ);

  // Fired together — three sequential awaits would be three round trips to
  // Singapore before the page could render a single pixel.
  const [stats, top, cat] = await Promise.all([
    canSeeAnalytics ? dashboardStats(db, principal) : null,
    canSeeAnalytics ? topProducts(db, principal, 5) : null,
    canSeeInventory ? catalogueStats(db, principal) : null,
  ]);

  return (
    <>
      <AdminHeader db={db} principal={principal} />

      <PageHeader
        title="Overview"
        subtitle="Booked is what customers ordered. Collected is money that actually reached you. With cash on delivery those are different numbers — and only one of them pays wages."
      />

      {stats && (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat
              label="Booked today"
              value={formatBdt(stats.bookedTodayMinor)}
              sub={`${stats.ordersToday} order${stats.ordersToday === 1 ? "" : "s"}`}
              tone="gold"
            />
            <Stat
              label="Booked · 7 days"
              value={formatBdt(stats.booked7dMinor)}
              sub="orders placed, not yet all collected"
            />
            <Stat
              label="Booked · 30 days"
              value={formatBdt(stats.booked30dMinor)}
              sub={`${stats.orders30d} orders · ${formatBdt(stats.aov30dMinor)} average`}
            />
            <Stat
              label="Revenue collected"
              value={formatBdt(stats.revenueAllMinor)}
              sub={`${formatBdt(stats.revenue30dMinor)} in the last 30 days`}
              tone="positive"
            />
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat
              label="Awaiting your call"
              value={String(stats.pending)}
              sub={`${formatBdt(stats.pendingValueMinor)} of stock held`}
              tone={stats.pending > 0 ? "gold" : "neutral"}
              href="/admin/orders?status=pending_verification"
            />
            <Stat
              label="Mid-payment"
              value={String(stats.awaitingPayment)}
              sub="on the payment page right now"
              href="/admin/orders?status=awaiting_payment"
            />
            <Stat
              label="Refused at the door"
              value={`${stats.rtoRatePct}%`}
              sub={
                stats.rtoCount + stats.deliveredCount > 0
                  ? `${stats.rtoCount} of ${stats.rtoCount + stats.deliveredCount} that reached a door`
                  : "nothing has reached a door yet"
              }
              tone={stats.rtoRatePct >= 15 ? "danger" : "neutral"}
              href="/admin/orders?status=rto"
            />
            <Stat
              label="Repeat customers"
              value={String(stats.repeatCustomers)}
              sub={`of ${stats.totalCustomers} who have ever ordered`}
            />
          </div>

          <div className="mt-8 grid gap-4 lg:grid-cols-3">
            {/* Top sellers */}
            <Card className="lg:col-span-2">
              <CardTitle
                action={
                  <Link
                    href="/admin/products"
                    className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-wide-luxe text-gold transition-colors hover:text-gold-soft"
                  >
                    All products <FiArrowRight size={11} aria-hidden />
                  </Link>
                }
              >
                Best sellers
              </CardTitle>

              {top && top.length > 0 ? (
                <ol className="mt-6 flex flex-col gap-4">
                  {top.map((p, i) => (
                    <li key={p.productSlug} className="flex items-center gap-4">
                      <span
                        aria-hidden
                        className="dash-num w-5 shrink-0 font-display text-sm text-ash"
                      >
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-display text-sm text-cream">
                          {p.productName}
                        </p>
                        <p className="mt-0.5 text-[10px] uppercase tracking-wide-luxe text-ash">
                          {p.units} sold
                        </p>
                      </div>
                      <span className="dash-num shrink-0 font-mono text-xs text-fog">
                        {formatBdt(p.revenueMinor)}
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <EmptyState
                  title="Nothing sold yet"
                  body="Best sellers appear here as soon as orders start arriving."
                />
              )}
            </Card>

            {/* How they pay */}
            <Card>
              <CardTitle>How they pay</CardTitle>
              {(() => {
                // Round ONCE and derive the remainder, so the two shares always
                // total 100. Rounding each independently gives 88% + 13% = 101%,
                // which is exactly the sort of detail that makes a dashboard
                // feel cheap.
                const total = stats.codOrders + stats.onlineOrders;
                const codPct = total > 0 ? Math.round((stats.codOrders / total) * 100) : 0;
                const onlinePct = total > 0 ? 100 - codPct : 0;
                return (
                  <div className="mt-6 flex flex-col gap-5">
                    <PayBar
                      label="Cash on delivery"
                      pct={codPct}
                      value={stats.codOrders}
                    />
                    <PayBar
                      label="Paid online"
                      pct={onlinePct}
                      value={stats.onlineOrders}
                    />
                  </div>
                );
              })()}
              <p className="mt-6 text-[11px] leading-relaxed text-ash">
                Every order that shifts from cash to prepaid is one that cannot be
                refused at the door.
              </p>
            </Card>
          </div>
        </>
      )}

      {/* Inventory */}
      {cat && (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Stat
            label="Products"
            value={String(cat.products)}
            sub={`${cat.activeProducts} active · ${cat.variants} variants`}
          />
          <Stat
            label="Units in stock"
            value={cat.unitsOnHand.toLocaleString("en-GB")}
            sub={`${cat.unitsReserved} reserved for open orders`}
          />
          <Stat
            label="Low stock"
            value={String(cat.lowStockVariants)}
            sub="variants at or below safety level"
            tone={cat.lowStockVariants > 0 ? "warning" : "neutral"}
            href="/admin/inventory"
            icon={cat.lowStockVariants > 0 ? <FiAlertTriangle size={14} /> : undefined}
          />
          <Stat
            label="Out of stock"
            value={String(cat.outOfStockVariants)}
            sub="unavailable to sell"
            tone={cat.outOfStockVariants > 0 ? "danger" : "neutral"}
            href="/admin/inventory"
          />
        </div>
      )}

      {!stats && !cat && (
        <Card className="mt-8">
          <p className="text-sm text-mist">
            Your role does not include analytics or inventory access.
          </p>
        </Card>
      )}
    </>
  );
}

/**
 * A share bar. Width is a plain inline style — one static number, no chart
 * library, no client JavaScript. A 40 KB charting dependency to draw a
 * rectangle is how dashboards get slow.
 */
function PayBar({
  label,
  pct,
  value,
}: {
  label: string;
  pct: number;
  value: number;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <p className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-mist">
          {label}
        </p>
        <p className="dash-num font-display text-sm text-cream">
          {pct}% <span className="text-[10px] text-ash">({value})</span>
        </p>
      </div>
      <div
        className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/8"
        role="img"
        aria-label={`${label}: ${pct} percent, ${value} orders`}
      >
        <div
          className="h-full rounded-full bg-gold"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
