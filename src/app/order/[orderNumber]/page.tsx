import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getDb } from "@/server/db/client";
import { getOrderByNumber } from "@/server/orders/checkout";
import { canViewOrder } from "@/server/orders/access";
import { getCurrentCustomer } from "@/server/customers/current";
import { formatBdt } from "@/lib/money";
import Button from "@/components/ui/Button";
import ClearBagOnArrival from "../ClearBagOnArrival";

export const metadata: Metadata = {
  title: "Order Confirmation",
  robots: { index: false },
};

/**
 * The order confirmation — the receipt handed over the counter.
 *
 * Access control lives in canViewOrder: the owning account, a signed-in
 * customer with the order's verified phone, or the unguessable guest token
 * (?t=). Anyone else sees a 404 indistinguishable from a wrong number.
 */

const STATUS_COPY: Record<string, { headline: string; note: string }> = {
  pending_verification: {
    headline: "Your order is with the house.",
    note: "We will call to confirm before anything is cut loose for dispatch — usually within a few hours.",
  },
  awaiting_payment: {
    headline: "Almost yours — payment is pending.",
    note: "The gateway has not confirmed this payment yet. If you completed it, this page will update shortly.",
  },
  confirmed: {
    headline: "Confirmed and being prepared.",
    note: "Your pieces are being wrapped in the atelier. The courier is next.",
  },
  packed: {
    headline: "Packed, sealed, and waiting for the courier.",
    note: "Your order leaves the atelier shortly.",
  },
  shipped: {
    headline: "On its way to you.",
    note: "The courier has your parcel. Keep your phone close — they will call.",
  },
  delivered: {
    headline: "Delivered. Wear it well.",
    note: "We hope it earns a permanent place in the wardrobe.",
  },
  cancelled: {
    headline: "This order was cancelled.",
    note: "Nothing was charged, and any held stock has been released.",
  },
};

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ t?: string }>;
}) {
  const { orderNumber } = await params;
  const { t } = await searchParams;

  const db = getDb();
  const found = await getOrderByNumber(db, decodeURIComponent(orderNumber));
  if (!found) notFound();

  const customer = await getCurrentCustomer();
  const allowed = canViewOrder(
    {
      customerId: found.order.customerId,
      customerPhone: found.order.customerPhone,
      accessToken: found.order.accessToken,
    },
    {
      customerId: customer?.customerId ?? null,
      customerPhone: customer?.phone ?? null,
      token: t ?? null,
    },
  );
  if (!allowed) notFound();

  const { order, items } = found;
  const status = STATUS_COPY[order.fulfillmentStatus] ?? STATUS_COPY.pending_verification!;
  const address = order.shippingAddress as {
    line1?: string;
    line2?: string;
    area?: string;
    city?: string;
    postcode?: string;
  };

  return (
    <div className="pt-24 md:pt-28">
      <ClearBagOnArrival />

      <div className="container-luxe max-w-4xl pb-28 pt-16 md:pt-24">
        <p className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
          Order {order.orderNumber}
        </p>
        <div aria-hidden className="gold-rule mt-5 w-24" />
        <h1 className="mt-7 font-display text-4xl font-light leading-[1.08] text-cream md:text-6xl">
          {status.headline}
        </h1>
        <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-mist">{status.note}</p>

        {order.paymentMethod === "cod" && order.codAmountMinor > 0 && (
          <p className="mt-6 inline-block rounded-full border border-gold/40 px-6 py-3 font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-gold-soft">
            To pay the courier: {formatBdt(order.codAmountMinor)}
          </p>
        )}

        {/* The pieces */}
        <div className="mt-14 rounded-3xl border border-cream/10 bg-charcoal/40 p-8">
          <h2 className="font-display text-2xl font-light text-cream">The Pieces</h2>
          <ul className="mt-4 divide-y divide-cream/8">
            {items.map((it) => (
              <li key={it.id} className="flex items-center gap-5 py-5">
                <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-charcoal">
                  {it.imageUrl && (
                    <Image src={it.imageUrl} alt={it.productName} fill sizes="64px" className="object-cover" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/product/${it.productSlug}`}
                    className="font-display text-[17px] font-light text-cream transition-colors hover:text-gold-soft"
                  >
                    {it.productName}
                  </Link>
                  <p className="mt-1 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
                    {it.size} · {it.colorName} · ×{it.quantity}
                  </p>
                </div>
                <p className="shrink-0 font-sans-luxe text-sm text-pearl">
                  {formatBdt(it.lineTotalMinor)}
                </p>
              </li>
            ))}
          </ul>

          <dl className="mt-2 space-y-3 border-t border-cream/10 pt-5 font-sans-luxe text-sm">
            <div className="flex justify-between text-mist">
              <dt>Subtotal</dt>
              <dd>{formatBdt(order.subtotalMinor)}</dd>
            </div>
            {order.discountMinor > 0 && (
              <div className="flex justify-between text-gold-soft">
                <dt>Discount{order.couponCode ? ` · ${order.couponCode}` : ""}</dt>
                <dd>−{formatBdt(order.discountMinor)}</dd>
              </div>
            )}
            <div className="flex justify-between text-mist">
              <dt>Delivery</dt>
              <dd>{order.shippingMinor === 0 ? "Complimentary" : formatBdt(order.shippingMinor)}</dd>
            </div>
            <div className="flex justify-between border-t border-cream/10 pt-4">
              <dt className="text-cream">Total</dt>
              <dd className="font-display text-2xl font-light text-cream">
                {formatBdt(order.totalMinor)}
              </dd>
            </div>
          </dl>
        </div>

        {/* Where it goes */}
        <div className="mt-8 grid gap-8 rounded-3xl border border-cream/10 bg-charcoal/40 p-8 sm:grid-cols-2">
          <div>
            <h2 className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
              Delivering To
            </h2>
            <p className="mt-4 font-display text-lg font-light text-cream">{order.customerName}</p>
            <p className="mt-2 text-sm leading-relaxed text-mist">
              {[address.line1, address.line2, address.area, address.city, address.postcode]
                .filter(Boolean)
                .join(", ")}
            </p>
            <p className="mt-2 font-sans-luxe text-sm text-fog">{order.customerPhone}</p>
          </div>
          <div>
            <h2 className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
              Payment
            </h2>
            <p className="mt-4 font-display text-lg font-light text-cream">
              {order.paymentMethod === "cod" ? "Cash on Delivery" : "Paid Online"}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-mist">
              {order.paymentMethod === "cod"
                ? "Have the amount ready for the courier; they carry no change for large notes."
                : "Settled securely via SSLCommerz."}
            </p>
          </div>
        </div>

        <div className="mt-12 flex flex-wrap gap-6">
          <Button href="/shop" variant="outline">
            Continue Browsing
          </Button>
          <Button href="/account" variant="ghost">
            View Your Orders
          </Button>
        </div>
      </div>
    </div>
  );
}
