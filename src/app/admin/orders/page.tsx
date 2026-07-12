import Link from "next/link";
import { requireAdmin } from "@/server/auth/current";
import { listOrders, orderStats } from "@/server/dal/orders";
import { formatBdt } from "@/lib/money";
import type { FulfillmentStatus } from "@/server/orders/state-machine";
import AdminHeader from "../AdminHeader";

/**
 * Orders, with the approval queue front and centre.
 *
 * `pending_verification` is the default view because that is the only list with
 * a deadline: every order in it is stock held hostage and a customer waiting for
 * a phone call.
 */
export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { db, principal } = await requireAdmin();
  const sp = await searchParams;

  const VALID: FulfillmentStatus[] = [
    "pending_verification",
    "verified",
    "processing",
    "packed",
    "shipped",
    "delivered",
    "completed",
    "cancelled",
    "rejected",
    "rto",
  ];
  const status = VALID.includes(sp.status as FulfillmentStatus)
    ? (sp.status as FulfillmentStatus)
    : undefined;

  const [rows, stats] = await Promise.all([
    listOrders(db, principal, status ? { status } : {}),
    orderStats(db, principal),
  ]);

  return (
    <>
      <AdminHeader db={db} principal={principal} />

      <h1 className="font-display text-3xl text-cream">Orders</h1>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Awaiting your call"
          value={String(stats.pending)}
          sub={formatBdt(stats.pendingValueMinor) + " held"}
          tone={stats.pending > 0 ? "warn" : "ok"}
        />
        <Stat label="In progress" value={String(stats.active)} sub="verified → shipped" />
        <Stat label="Completed" value={String(stats.completed)} sub="delivered" />
        <Stat
          label="Revenue collected"
          value={formatBdt(stats.revenueMinor)}
          sub="cash actually received"
        />
      </div>

      <p className="mt-3 max-w-2xl text-[11px] leading-relaxed text-ash">
        Revenue counts money <em>collected</em>, not orders placed. A cash-on-delivery
        order that has not been delivered is a hope, not income — counting it
        otherwise is how a business fools itself.
      </p>

      <nav className="mt-8 flex flex-wrap gap-2" aria-label="Filter by status">
        <Tab href="/admin/orders" active={!status}>
          All
        </Tab>
        <Tab
          href="/admin/orders?status=pending_verification"
          active={status === "pending_verification"}
        >
          Approval queue{stats.pending > 0 ? ` (${stats.pending})` : ""}
        </Tab>
        <Tab href="/admin/orders?status=verified" active={status === "verified"}>
          Verified
        </Tab>
        <Tab href="/admin/orders?status=shipped" active={status === "shipped"}>
          Shipped
        </Tab>
        <Tab href="/admin/orders?status=rejected" active={status === "rejected"}>
          Rejected
        </Tab>
      </nav>

      <div className="mt-6 overflow-x-auto rounded-2xl border border-white/10">
        <table className="w-full min-w-[860px] border-collapse text-left">
          <caption className="sr-only">Orders</caption>
          <thead>
            <tr className="border-b border-white/10 bg-white/[0.03]">
              <Th>Order</Th>
              <Th>Customer</Th>
              <Th className="text-right">Items</Th>
              <Th className="text-right">Total</Th>
              <Th>Status</Th>
              <Th>Payment</Th>
              <Th>Placed</Th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-14 text-center text-sm text-mist">
                  {status === "pending_verification"
                    ? "Nothing is waiting for a confirmation call."
                    : "No orders yet."}
                </td>
              </tr>
            )}

            {rows.map((o) => (
              <tr
                key={o.id}
                className="border-b border-white/5 last:border-0 hover:bg-white/[0.03]"
              >
                <td className="px-5 py-4">
                  <Link
                    href={`/admin/orders/${o.orderNumber}`}
                    className="font-mono text-xs text-cream hover:text-gold"
                  >
                    {o.orderNumber}
                  </Link>
                  {o.highValue && (
                    <p className="mt-1 inline-flex rounded-full border border-gold/40 bg-gold/10 px-2 py-0.5 font-sans-luxe text-[9px] uppercase tracking-wide-luxe text-gold">
                      High value
                    </p>
                  )}
                </td>
                <td className="px-5 py-4">
                  <p className="text-sm text-cream">{o.customerName}</p>
                  <p className="font-mono text-[10px] text-ash">{o.customerPhone}</p>
                </td>
                <td className="px-5 py-4 text-right font-mono text-sm text-mist">
                  {o.itemCount}
                </td>
                <td className="px-5 py-4 text-right font-mono text-sm text-cream">
                  {formatBdt(o.totalMinor)}
                </td>
                <td className="px-5 py-4">
                  <StatusPill status={o.fulfillmentStatus} />
                </td>
                <td className="px-5 py-4">
                  <span className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
                    {o.paymentStatus}
                  </span>
                </td>
                <td className="px-5 py-4 text-[11px] text-ash">
                  {new Date(o.placedAt).toLocaleString("en-GB", {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
        className={`mt-3 font-display text-2xl ${
          tone === "warn" ? "text-gold" : "text-cream"
        }`}
      >
        {value}
      </p>
      {sub && <p className="mt-1 text-[11px] text-mist">{sub}</p>}
    </div>
  );
}

function Tab({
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
      aria-current={active ? "page" : undefined}
      className={`rounded-full px-4 py-2 font-sans-luxe text-[10px] uppercase tracking-wide-luxe transition-colors ${
        active
          ? "bg-cream text-noir"
          : "border border-white/15 text-mist hover:bg-white/5 hover:text-cream"
      }`}
    >
      {children}
    </Link>
  );
}

const STATUS_STYLES: Record<string, string> = {
  pending_verification: "border-gold/40 bg-gold/10 text-gold",
  verified: "border-white/20 bg-white/5 text-cream",
  processing: "border-white/20 bg-white/5 text-cream",
  packed: "border-white/20 bg-white/5 text-cream",
  shipped: "border-white/20 bg-white/5 text-cream",
  delivered: "border-white/15 bg-transparent text-fog",
  completed: "border-white/15 bg-transparent text-fog",
  cancelled: "border-white/10 bg-transparent text-ash",
  rejected: "border-bordeaux-soft/40 bg-bordeaux/20 text-bordeaux-soft",
  rto: "border-bordeaux-soft/40 bg-bordeaux/20 text-bordeaux-soft",
  returned: "border-white/10 bg-transparent text-ash",
};

function StatusPill({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex rounded-full border px-3 py-1 font-sans-luxe text-[9px] uppercase tracking-wide-luxe ${
        STATUS_STYLES[status] ?? "border-white/10 text-ash"
      }`}
    >
      {status.replace(/_/g, " ")}
    </span>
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
