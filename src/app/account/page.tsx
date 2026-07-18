import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { FiPackage, FiArrowRight } from "react-icons/fi";
import { requireCustomer } from "@/server/customers/current";
import { listCustomerOrders } from "@/server/customers/orders";
import { listAddresses } from "@/server/customers/addresses";
import { formatBdt } from "@/lib/money";
import {
  Badge,
  Card,
  CardTitle,
  EmptyState,
  PageHeader,
  Stat,
  fulfilmentMeta,
} from "@/components/dash";
import AccountClient from "./AccountClient";

export const metadata: Metadata = {
  title: "My account",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/**
 * The customer's dashboard.
 *
 * Built from the same primitives as the admin portal, so the two halves of the
 * product are visibly one product. Statuses come from the shared vocabulary —
 * this page used to keep its own private label map, which meant the same order
 * could read as "Awaiting confirmation" here and "pending_verification" to the
 * person on the phone about to call them.
 *
 * The summary figures are derived in memory from orders we already fetched. A
 * separate COUNT query per tile would be three more round trips to Singapore to
 * compute what we are already holding.
 */
export default async function AccountPage() {
  const { db, customer } = await requireCustomer();

  const [orders, addresses] = await Promise.all([
    listCustomerOrders(db, customer.customerId),
    listAddresses(db, customer.customerId),
  ]);

  const OPEN = new Set([
    "awaiting_payment",
    "pending_verification",
    "verified",
    "processing",
    "packed",
    "shipped",
  ]);
  const open = orders.filter((o) => OPEN.has(o.fulfillmentStatus));
  const spent = orders
    .filter((o) => ["delivered", "completed"].includes(o.fulfillmentStatus))
    .reduce((n, o) => n + o.totalMinor, 0);

  const firstName = customer.name?.split(" ")[0];

  return (
    <div className="container-luxe max-w-5xl py-16">
      <PageHeader
        title={firstName ? `Hello, ${firstName}` : "My account"}
        subtitle={customer.phone}
      />

      {/* ── At a glance ── */}
      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        <Stat
          label="Orders placed"
          value={String(orders.length)}
          sub={orders.length === 0 ? "nothing yet" : "all time"}
        />
        <Stat
          label="In progress"
          value={String(open.length)}
          sub={open.length > 0 ? "on their way to you" : "nothing open"}
          tone={open.length > 0 ? "gold" : "neutral"}
        />
        <Stat
          label="Total spent"
          value={formatBdt(spent)}
          sub="on delivered orders"
        />
      </div>

      {/* ── Orders ── */}
      <Card className="mt-8">
        <CardTitle
          action={
            orders.length > 0 ? (
              <Link
                href="/shop"
                className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-wide-luxe text-gold transition-colors hover:text-gold-soft"
              >
                Shop again <FiArrowRight size={11} aria-hidden />
              </Link>
            ) : undefined
          }
        >
          Order history
        </CardTitle>

        {orders.length === 0 ? (
          <EmptyState
            icon={<FiPackage size={18} />}
            title="No orders yet"
            body="When you buy something, it will appear here — with its status and where it has got to."
            action={{ label: "Start shopping", href: "/shop" }}
          />
        ) : (
          <ul className="mt-6 flex flex-col gap-3">
            {orders.map((o) => {
              const meta = fulfilmentMeta(o.fulfillmentStatus);
              return (
                <li key={o.orderNumber}>
                  <Link
                    href={`/order/${o.orderNumber}`}
                    className="dash-lift flex items-center gap-4 rounded-xl border border-white/8 bg-white/[0.02] p-4"
                  >
                    <div className="relative h-16 w-13 shrink-0 overflow-hidden rounded-lg bg-charcoal">
                      {o.firstItemImage && (
                        <Image
                          src={o.firstItemImage}
                          alt=""
                          fill
                          sizes="52px"
                          className="object-cover"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="dash-num font-mono text-[10px] text-ash">
                        {o.orderNumber}
                      </p>
                      <p className="mt-1 truncate font-display text-sm text-cream">
                        {o.firstItemName}
                        {o.itemCount > 1 && (
                          <span className="text-mist"> +{o.itemCount - 1} more</span>
                        )}
                      </p>
                      <p className="mt-1.5 text-[10px] text-ash">
                        {new Date(o.placedAt).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <span className="dash-num font-display text-lg text-cream">
                        {formatBdt(o.totalMinor)}
                      </span>
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <AccountClient
        name={customer.name ?? ""}
        email={customer.email ?? ""}
        addresses={addresses.map((a) => ({
          id: a.id,
          label: a.label,
          recipientName: a.recipientName,
          phone: a.phone,
          line1: a.line1,
          line2: a.line2,
          area: a.area,
          city: a.city,
          postcode: a.postcode,
          isDefault: a.isDefault === 1,
        }))}
      />
    </div>
  );
}
