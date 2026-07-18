import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/server/auth/current";
import { getOrderDetail } from "@/server/dal/orders";
import { formatBdt } from "@/lib/money";
import { allowedEvents } from "@/server/orders/state-machine";
import type { FulfillmentStatus } from "@/server/orders/state-machine";
import { Badge, fulfilmentMeta, paymentMeta } from "@/components/dash";
import AdminHeader from "../../AdminHeader";
import OrderActions from "./OrderActions";

/**
 * One order: everything needed to make the confirmation call, and to act on it.
 *
 * The available actions come from the state machine, so the UI cannot offer an
 * illegal move — you will not find a "ship" button on an order nobody verified.
 */
export default async function AdminOrderPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { db, principal } = await requireAdmin();
  const { orderNumber } = await params;

  const detail = await getOrderDetail(db, principal, orderNumber);
  if (!detail) notFound();

  const { order, items, events, messages, highValue } = detail;
  const status = order.fulfillmentStatus as FulfillmentStatus;
  const address = order.shippingAddress as {
    line1: string;
    area: string;
    city: string;
    notes?: string;
  };

  return (
    <>
      <AdminHeader db={db} principal={principal} />

      <Link
        href="/admin/orders"
        className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash hover:text-cream"
      >
        ← All orders
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-6">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl text-cream">{order.orderNumber}</h1>
            {/* The SAME words the customer sees on their own order page. */}
            <Badge tone={fulfilmentMeta(status).tone} title={fulfilmentMeta(status).hint}>
              {fulfilmentMeta(status).label}
            </Badge>
            {highValue && (
              <Badge tone="gold">High value — check carefully</Badge>
            )}
          </div>
          <p className="mt-2 text-[11px] text-ash">
            Placed{" "}
            {new Date(order.placedAt).toLocaleString("en-GB", {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </p>
        </div>

        <div className="text-right">
          <p className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
            {order.paymentStatus === "paid" ? "Paid online" : "Cash to collect"}
          </p>
          <p className="dash-num mt-1 font-display text-3xl text-cream">
            {formatBdt(
              order.paymentStatus === "paid"
                ? order.totalMinor
                : order.codAmountMinor,
            )}
          </p>
          <p className="mt-2 flex justify-end">
            <Badge tone={paymentMeta(order.paymentStatus).tone}>
              {paymentMeta(order.paymentStatus).label}
            </Badge>
          </p>
        </div>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_360px]">
        {/* ── Left: what to do ── */}
        <div className="flex flex-col gap-6">
          <section className="rounded-2xl border border-gold/25 bg-gold/[0.04] p-7">
            <h2 className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-gold">
              {status === "pending_verification"
                ? "Confirmation call"
                : "Actions"}
            </h2>
            {status === "pending_verification" && (
              <p className="mt-3 text-sm leading-relaxed text-mist">
                Call{" "}
                <a
                  href={`tel:${order.customerPhone}`}
                  className="font-mono text-cream underline-offset-4 hover:underline"
                >
                  {order.customerPhone}
                </a>{" "}
                to confirm the order before dispatch. The phone was verified by
                one-time code at checkout, but the call is what stops a parcel
                being refused at the door.
              </p>
            )}
            <div className="mt-5">
              <OrderActions
                orderNumber={order.orderNumber}
                events={allowedEvents(status)}
              />
            </div>
          </section>

          {/* Items */}
          <section className="dash-surface rounded-2xl p-7">
            <h2 className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
              Items ({items.length})
            </h2>
            <ul className="mt-5 flex flex-col gap-4">
              {items.map((i) => (
                <li key={i.id} className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-display text-base text-cream">
                      {i.productName}
                    </p>
                    <p className="mt-0.5 text-[11px] text-ash">
                      {i.size} · {i.colorName} · ×{i.quantity}
                      <span className="ml-2 font-mono">{i.sku}</span>
                    </p>
                  </div>
                  <span className="font-mono text-sm text-mist">
                    {formatBdt(i.lineTotalMinor)}
                  </span>
                </li>
              ))}
            </ul>

            <dl className="mt-6 flex flex-col gap-2 border-t border-white/10 pt-5 text-sm">
              <div className="flex justify-between">
                <dt className="text-mist">Subtotal</dt>
                <dd className="text-cream">{formatBdt(order.subtotalMinor)}</dd>
              </div>
              {order.discountMinor > 0 && (
                <div className="flex justify-between">
                  <dt className="text-mist">Discount ({order.couponCode})</dt>
                  <dd className="text-gold">−{formatBdt(order.discountMinor)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-mist">Delivery</dt>
                <dd className="text-cream">
                  {order.shippingMinor === 0
                    ? "Complimentary"
                    : formatBdt(order.shippingMinor)}
                </dd>
              </div>
              <div className="mt-2 flex justify-between border-t border-white/10 pt-4">
                <dt className="font-display text-base text-cream">Total</dt>
                <dd className="font-display text-xl text-cream">
                  {formatBdt(order.totalMinor)}
                </dd>
              </div>
            </dl>

            <p className="mt-5 text-[10px] leading-relaxed text-ash">
              These figures are a snapshot taken when the order was placed. They
              never re-derive from the live catalogue — if a price changes
              tomorrow, this order must not change with it.
            </p>
          </section>
        </div>

        {/* ── Right: who and where ── */}
        <div className="flex flex-col gap-6">
          <section className="dash-surface rounded-2xl p-7">
            <h2 className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
              Customer
            </h2>
            <p className="mt-4 text-sm text-cream">{order.customerName}</p>
            <a
              href={`tel:${order.customerPhone}`}
              className="mt-1 block font-mono text-sm text-gold hover:underline"
            >
              {order.customerPhone}
            </a>
            {order.customerEmail && (
              <p className="mt-1 text-[11px] text-mist">{order.customerEmail}</p>
            )}
            <p className="mt-3 inline-flex items-center gap-1.5 text-[10px] text-gold">
              {order.phoneVerified === 1
                ? "✓ Phone verified by one-time code"
                : "⚠ Phone NOT verified"}
            </p>
          </section>

          <section className="dash-surface rounded-2xl p-7">
            <h2 className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
              Delivering to
            </h2>
            <address className="mt-4 not-italic text-sm leading-relaxed text-mist">
              {address.line1}
              <br />
              {address.area}, {address.city}
            </address>
            {address.notes && (
              <p className="mt-3 rounded-lg bg-white/5 px-3 py-2 text-[11px] text-fog">
                {address.notes}
              </p>
            )}
          </section>

          {/* Timeline */}
          <section className="dash-surface rounded-2xl p-7">
            <h2 className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
              Timeline
            </h2>
            <ol className="mt-5 flex flex-col gap-4">
              {events.map((e) => (
                <li key={e.id} className="border-l border-white/10 pl-4">
                  <p className="text-xs text-cream">
                    {e.fromStatus
                      ? `${e.fromStatus.replace(/_/g, " ")} → ${e.toStatus.replace(/_/g, " ")}`
                      : e.toStatus.replace(/_/g, " ")}
                  </p>
                  <p className="mt-0.5 text-[10px] text-ash">
                    {e.actorType} ·{" "}
                    {new Date(e.createdAt).toLocaleString("en-GB", {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                  {e.note && (
                    <p className="mt-1 text-[11px] italic text-fog">{e.note}</p>
                  )}
                </li>
              ))}
            </ol>
          </section>

          {/* What we told the customer — and whether it actually reached them. */}
          <section className="dash-surface rounded-2xl p-7">
            <h2 className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
              Messages sent
            </h2>
            {messages.length === 0 ? (
              <p className="mt-4 text-[11px] text-ash">
                No messages sent for this order yet.
              </p>
            ) : (
              <ul className="mt-5 flex flex-col gap-4">
                {messages.map((m) => (
                  <li key={m.id} className="border-l border-white/10 pl-4">
                    <p className="flex items-center gap-2 text-xs text-cream">
                      {m.event.replace(/_/g, " ")}
                      <span
                        className={
                          m.status === "sent"
                            ? "text-[10px] uppercase tracking-wide-luxe text-gold"
                            : "text-[10px] uppercase tracking-wide-luxe text-bordeaux-soft"
                        }
                      >
                        {m.status}
                      </span>
                    </p>
                    <p className="mt-0.5 text-[10px] text-ash">
                      {m.channel} → {m.recipient} ·{" "}
                      {new Date(m.createdAt).toLocaleString("en-GB", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                    <p className="mt-1 text-[11px] italic text-fog">{m.body}</p>
                    {m.error && (
                      <p className="mt-1 text-[10px] text-bordeaux-soft">
                        Failed: {m.error}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
