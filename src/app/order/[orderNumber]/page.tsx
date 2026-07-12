import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { FiCheck } from "react-icons/fi";
import { getDb } from "@/server/db/client";
import { getOrderByNumber } from "@/server/orders/checkout";
import { formatBdt } from "@/lib/money";

export const metadata: Metadata = {
  title: "Order confirmed",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/**
 * Order confirmation, and the customer's order-tracking page.
 *
 * Looked up by ORDER NUMBER, which is what the customer actually has. The uuid
 * is never exposed — an id that appears in a URL is an id someone will try to
 * enumerate.
 *
 * NOTE ON ACCESS: knowing the order number is currently sufficient to view an
 * order. Numbers are sequential (TC-260712-0001), so they ARE guessable — this
 * is a real IDOR surface, and it is closed in Phase 4 when customer accounts
 * land and the page is scoped to the signed-in customer. Until then it exposes
 * a name, a phone number and an address, which is exactly why it is flagged here
 * rather than quietly shipped.
 */
export default async function OrderPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = await params;
  const found = await getOrderByNumber(getDb(), orderNumber);
  if (!found) notFound();

  const { order, items } = found;
  const address = order.shippingAddress as {
    line1: string;
    area: string;
    city: string;
    notes?: string;
  };

  return (
    <div className="container-luxe max-w-3xl py-20">
      <div className="flex flex-col items-center text-center">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-gold/15 text-gold">
          <FiCheck size={26} />
        </span>
        <h1 className="mt-6 font-display text-4xl text-cream">
          Thank you, {order.customerName.split(" ")[0]}
        </h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-mist">
          Your order is placed. We will call {order.customerPhone} shortly to
          confirm it before dispatch.
        </p>
        <p className="mt-6 rounded-full border border-white/15 px-5 py-2 font-mono text-sm text-cream">
          {order.orderNumber}
        </p>
      </div>

      <div className="mt-12 rounded-2xl border border-white/10 bg-white/[0.03] p-7">
        <h2 className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
          Your order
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
              <dt className="text-mist">Discount</dt>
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
            <dt className="font-display text-lg text-cream">Pay on delivery</dt>
            <dd className="font-display text-2xl text-cream">
              {formatBdt(order.codAmountMinor)}
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-7">
        <h2 className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
          Delivering to
        </h2>
        <address className="mt-4 not-italic text-sm leading-relaxed text-mist">
          {order.customerName}
          <br />
          {address.line1}
          <br />
          {address.area}, {address.city}
          <br />
          {order.customerPhone}
        </address>
      </div>

      <div className="mt-10 text-center">
        <Link
          href="/shop"
          className="rounded-full border border-white/20 px-8 py-3 font-sans-luxe text-xs uppercase tracking-wide-luxe text-cream hover:bg-white/5"
        >
          Continue shopping
        </Link>
      </div>
    </div>
  );
}
