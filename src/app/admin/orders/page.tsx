import Link from "next/link";
import { FiSearch, FiInbox } from "react-icons/fi";
import { requireAdmin } from "@/server/auth/current";
import { listOrders, orderStats } from "@/server/dal/orders";
import { formatBdt } from "@/lib/money";
import type { FulfillmentStatus } from "@/server/orders/state-machine";
import {
  Badge,
  Card,
  EmptyState,
  PageHeader,
  Stat,
  TBody,
  TD,
  TH,
  THead,
  TR,
  Table,
  fulfilmentMeta,
  paymentMeta,
} from "@/components/dash";
import AdminHeader from "../AdminHeader";

/**
 * Orders, with the approval queue front and centre.
 *
 * `pending_verification` is the only list with a deadline: every order in it is
 * stock held hostage and a customer waiting for a phone call.
 *
 * Search and paging are a plain GET <form> and plain <a> links — no client
 * JavaScript at all. The whole screen hydrates nothing.
 */

const VALID: FulfillmentStatus[] = [
  "awaiting_payment",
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

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; c?: string }>;
}) {
  const { db, principal } = await requireAdmin();
  const sp = await searchParams;

  const status = VALID.includes(sp.status as FulfillmentStatus)
    ? (sp.status as FulfillmentStatus)
    : undefined;
  const q = sp.q?.trim() || undefined;

  // The cursor STACK lives in the URL, so Back works with keyset paging and the
  // page stays shareable and refresh-safe. The last entry is where we are now.
  const stack = (sp.c ?? "").split(",").filter(Boolean);
  const cursor = stack[stack.length - 1];

  const [page, stats] = await Promise.all([
    listOrders(db, principal, {
      ...(status ? { status } : {}),
      ...(q ? { search: q } : {}),
      ...(cursor ? { cursor } : {}),
      limit: 25,
    }),
    orderStats(db, principal),
  ]);

  const href = (over: { status?: string; q?: string; c?: string[] }) => {
    const p = new URLSearchParams();
    const s = over.status ?? status;
    const term = over.q ?? q;
    const c = over.c ?? [];
    if (s) p.set("status", s);
    if (term) p.set("q", term);
    if (c.length) p.set("c", c.join(","));
    const s2 = p.toString();
    return `/admin/orders${s2 ? `?${s2}` : ""}`;
  };

  return (
    <>
      <AdminHeader db={db} principal={principal} />

      <PageHeader
        title="Orders"
        subtitle="Revenue counts money collected, not orders placed. A cash-on-delivery order that has not been delivered is a hope, not income."
      />

      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Awaiting your call"
          value={String(stats.pending)}
          sub={`${formatBdt(stats.pendingValueMinor)} held`}
          tone={stats.pending > 0 ? "gold" : "neutral"}
          href={href({ status: "pending_verification", c: [] })}
        />
        <Stat label="In progress" value={String(stats.active)} sub="verified → shipped" />
        <Stat label="Completed" value={String(stats.completed)} sub="delivered" />
        <Stat
          label="Revenue collected"
          value={formatBdt(stats.revenueMinor)}
          sub="cash actually received"
          tone="positive"
        />
      </div>

      {/* Filters + search. A GET form: no JS, back/forward and refresh all work. */}
      <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <nav className="flex flex-wrap gap-2" aria-label="Filter orders by status">
          <Tab href={href({ status: "", c: [] })} active={!status}>
            All
          </Tab>
          <Tab
            href={href({ status: "pending_verification", c: [] })}
            active={status === "pending_verification"}
          >
            Approval queue{stats.pending > 0 ? ` · ${stats.pending}` : ""}
          </Tab>
          <Tab href={href({ status: "verified", c: [] })} active={status === "verified"}>
            Confirmed
          </Tab>
          <Tab href={href({ status: "shipped", c: [] })} active={status === "shipped"}>
            Shipped
          </Tab>
          <Tab href={href({ status: "rto", c: [] })} active={status === "rto"}>
            Refused
          </Tab>
        </nav>

        <form method="GET" action="/admin/orders" className="flex items-center gap-2">
          {status && <input type="hidden" name="status" value={status} />}
          <label htmlFor="order-search" className="sr-only">
            Search orders by number, name or phone
          </label>
          <div className="relative">
            <FiSearch
              aria-hidden
              size={14}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ash"
            />
            <input
              id="order-search"
              name="q"
              defaultValue={q ?? ""}
              placeholder="Order, name or phone"
              className="w-full rounded-full border border-white/12 bg-white/[0.04] py-2.5 pl-9 pr-4 text-xs text-cream placeholder:text-ash focus:border-gold focus:outline-none lg:w-72"
            />
          </div>
          <button
            type="submit"
            className="rounded-full border border-white/15 px-4 py-2.5 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-mist transition-colors hover:bg-white/5 hover:text-cream"
          >
            Search
          </button>
        </form>
      </div>

      <Card className="mt-6 p-0 md:p-0">
        <div className="p-6 md:p-7">
          {page.rows.length === 0 ? (
            <EmptyState
              icon={<FiInbox size={18} />}
              title={
                q
                  ? "Nothing matches that search"
                  : status === "pending_verification"
                    ? "Nothing is waiting for a confirmation call"
                    : "No orders yet"
              }
              body={
                q
                  ? "Try an order number, a customer name, or a phone number."
                  : status === "pending_verification"
                    ? "The queue is clear. Every order has been dealt with."
                    : "Orders will appear here the moment a customer checks out."
              }
            />
          ) : (
            <Table caption="Orders">
              <THead>
                <TH>Order</TH>
                <TH>Customer</TH>
                <TH align="right">Items</TH>
                <TH align="right">Total</TH>
                <TH>Status</TH>
                <TH>Payment</TH>
                <TH align="right">Placed</TH>
              </THead>
              <TBody>
                {page.rows.map((o) => {
                  const f = fulfilmentMeta(o.fulfillmentStatus);
                  const p = paymentMeta(o.paymentStatus);
                  return (
                    <TR key={o.id}>
                      <TD>
                        <Link
                          href={`/admin/orders/${o.orderNumber}`}
                          className="font-mono text-xs text-cream transition-colors hover:text-gold"
                        >
                          {o.orderNumber}
                        </Link>
                        {o.highValue && (
                          <span className="ml-2 inline-block align-middle">
                            <Badge tone="gold" title="Worth a closer look on the call">
                              High value
                            </Badge>
                          </span>
                        )}
                      </TD>
                      <TD>
                        <p className="text-sm text-cream">{o.customerName}</p>
                        <p className="dash-num mt-0.5 font-mono text-[10px] text-ash">
                          {o.customerPhone}
                        </p>
                      </TD>
                      <TD align="right" numeric>
                        {o.itemCount}
                      </TD>
                      <TD align="right" numeric className="text-cream">
                        {formatBdt(o.totalMinor)}
                      </TD>
                      <TD>
                        <Badge tone={f.tone} title={f.hint}>
                          {f.label}
                        </Badge>
                      </TD>
                      <TD>
                        <Badge tone={p.tone}>{p.label}</Badge>
                      </TD>
                      <TD align="right" className="whitespace-nowrap text-[11px] text-ash">
                        {new Date(o.placedAt).toLocaleString("en-GB", {
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          )}
        </div>

        {(page.nextCursor || stack.length > 0) && (
          <div className="flex items-center justify-between border-t border-white/6 px-6 py-4 md:px-7">
            <p className="text-[10px] uppercase tracking-wide-luxe text-ash">
              Page {stack.length + 1}
            </p>
            <div className="flex gap-2">
              <PageLink
                href={href({ c: stack.slice(0, -1) })}
                disabled={stack.length === 0}
              >
                Back
              </PageLink>
              <PageLink
                href={href({ c: [...stack, page.nextCursor ?? ""] })}
                disabled={!page.nextCursor}
              >
                Next
              </PageLink>
            </div>
          </div>
        )}
      </Card>
    </>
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
      className={`rounded-full px-4 py-2 font-sans-luxe text-[10px] uppercase tracking-wide-luxe transition-colors duration-300 ${
        active
          ? "bg-cream text-noir"
          : "border border-white/12 text-mist hover:bg-white/5 hover:text-cream"
      }`}
    >
      {children}
    </Link>
  );
}

function PageLink({
  href,
  disabled,
  children,
}: {
  href: string;
  disabled: boolean;
  children: React.ReactNode;
}) {
  if (disabled) {
    return (
      <span
        aria-disabled
        className="cursor-not-allowed rounded-full border border-white/8 px-4 py-2 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash/40"
      >
        {children}
      </span>
    );
  }
  return (
    <Link
      href={href}
      className="rounded-full border border-white/15 px-4 py-2 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-mist transition-colors hover:bg-white/5 hover:text-cream"
    >
      {children}
    </Link>
  );
}
