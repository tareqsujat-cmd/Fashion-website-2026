"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { HiXMark, HiMinus, HiPlus } from "react-icons/hi2";
import { FiShoppingBag, FiLock } from "react-icons/fi";
import { useCart } from "@/store/useStore";
import { useMounted } from "@/hooks/useMounted";
import { formatPrice } from "@/lib/utils";
import TextReveal from "@/components/ui/TextReveal";
import Button from "@/components/ui/Button";

/**
 * PREVIEW ONLY. These mirror the server's rules (see server/orders/pricing.ts)
 * so the bag does not show a total that checkout then contradicts — but they are
 * not authoritative. Every figure is recomputed server-side at checkout, and
 * again when the order is written. The browser never decides a price.
 */
const FREE_SHIP = 5000; // ৳5,000, matching FREE_DELIVERY_THRESHOLD_MINOR
const DELIVERY_FEE = 80; // ৳80, matching DELIVERY_FEE_MINOR

/**
 * Recognised promotional codes → discount rate.
 *
 * SECURITY: this is a *presentational* preview only. Previously any non-empty
 * string applied a flat 10% discount, so a visitor could type anything and see
 * a reduced total. Validating here removes that, but the browser can still be
 * edited — so the checkout backend MUST independently re-validate the code and
 * recompute the amount charged. Never let the client decide the price.
 */
const PROMO_CODES: Record<string, number> = {
  ATELIER10: 0.1,
};

export default function CartView() {
  const mounted = useMounted();
  const lines = useCart((s) => s.lines);
  const setQty = useCart((s) => s.setQuantity);
  const remove = useCart((s) => s.remove);

  const [promo, setPromo] = useState("");
  const [appliedCode, setAppliedCode] = useState<string | null>(null);
  const [promoError, setPromoError] = useState("");

  const applyPromo = () => {
    const code = promo.trim().toUpperCase();
    if (!code) return;
    if (code in PROMO_CODES) {
      setAppliedCode(code);
      setPromoError("");
    } else {
      setAppliedCode(null);
      setPromoError("That code isn’t recognised.");
    }
  };

  const rate = appliedCode ? PROMO_CODES[appliedCode] : 0;
  const subtotal = lines.reduce((n, l) => n + l.price * l.quantity, 0);
  const discount = Math.round(subtotal * rate);
  const shipping = subtotal >= FREE_SHIP || subtotal === 0 ? 0 : DELIVERY_FEE;
  const total = subtotal - discount + shipping;

  if (mounted && lines.length === 0) {
    return (
      <div className="container-luxe flex min-h-[60vh] flex-col items-center justify-center gap-6 py-24 text-center">
        <FiShoppingBag size={48} className="text-ash" />
        <TextReveal
          as="h1"
          text="Your bag is empty"
          className="justify-center font-display text-4xl text-cream md:text-5xl"
        />
        <p className="max-w-md text-mist">
          Timeless pieces await. Explore the collection and begin your edit.
        </p>
        <Button href="/shop" variant="solid" size="lg">
          Explore the collection
        </Button>
      </div>
    );
  }

  return (
    <div className="container-luxe py-16 md:py-24">
      <span className="flex items-center gap-3 font-sans-luxe text-[11px] uppercase tracking-luxe text-gold">
        <span className="h-px w-8 bg-gold/60" /> Checkout
      </span>
      <TextReveal
        as="h1"
        text="Your Shopping Bag"
        className="mt-4 font-display text-5xl text-cream md:text-7xl"
      />

      <div className="mt-12 grid grid-cols-1 gap-12 lg:grid-cols-3">
        {/* Lines */}
        <div className="lg:col-span-2">
          <div className="flex flex-col">
            <AnimatePresence>
              {mounted &&
                lines.map((l) => (
                  <motion.div
                    key={l.id}
                    layout
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, x: -40 }}
                    className="flex gap-5 border-b border-white/10 py-6"
                  >
                    <Link
                      href={`/product/${l.slug}`}
                      className="relative aspect-[3/4] w-24 shrink-0 overflow-hidden rounded-xl bg-charcoal sm:w-28"
                    >
                      <Image
                        src={l.image}
                        alt={l.name}
                        fill
                        sizes="112px"
                        className="object-cover"
                      />
                    </Link>
                    <div className="flex flex-1 flex-col justify-between">
                      <div className="flex justify-between gap-4">
                        <div>
                          <span className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-gold">
                            {l.brand}
                          </span>
                          <Link href={`/product/${l.slug}`}>
                            <h3 className="font-display text-xl text-cream">
                              {l.name}
                            </h3>
                          </Link>
                          <p className="mt-1 font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-ash">
                            {l.color} · Size {l.size}
                          </p>
                        </div>
                        <button
                          onClick={() => remove(l.id)}
                          aria-label="Remove item"
                          className="h-fit text-ash hover:text-cream"
                        >
                          <HiXMark size={20} />
                        </button>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4 rounded-full border border-white/15 px-4 py-2">
                          <button
                            onClick={() => setQty(l.id, l.quantity - 1)}
                            aria-label="Decrease"
                            className="text-cream hover:text-gold"
                          >
                            <HiMinus size={13} />
                          </button>
                          <span className="w-5 text-center font-sans-luxe text-sm text-cream">
                            {l.quantity}
                          </span>
                          <button
                            onClick={() => setQty(l.id, l.quantity + 1)}
                            aria-label="Increase"
                            className="text-cream hover:text-gold"
                          >
                            <HiPlus size={13} />
                          </button>
                        </div>
                        <span className="font-display text-xl text-cream">
                          {formatPrice(l.price * l.quantity)}
                        </span>
                      </div>
                    </div>
                  </motion.div>
                ))}
            </AnimatePresence>
          </div>

          <Link
            href="/shop"
            className="mt-8 inline-flex items-center gap-2 font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-mist hover:text-cream"
          >
            ← Continue shopping
          </Link>
        </div>

        {/* Summary */}
        <div className="lg:col-span-1">
          <div className="sticky top-28 rounded-2xl border border-white/10 glass p-7">
            <h2 className="font-display text-2xl text-cream">Order Summary</h2>

            {/* Promo */}
            <div className="mt-6 flex gap-2">
              <input
                value={promo}
                onChange={(e) => setPromo(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && applyPromo()}
                placeholder="Promo code"
                aria-label="Promo code"
                aria-invalid={promoError ? true : undefined}
                className="flex-1 rounded-full border border-white/15 bg-noir/40 px-4 py-3 font-body text-xs text-cream placeholder:text-ash focus:border-gold focus:outline-none"
              />
              <button
                onClick={applyPromo}
                className="rounded-full bg-cream px-5 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-noir hover:bg-gold"
              >
                Apply
              </button>
            </div>
            {/* Announced to screen readers when the result changes. */}
            {appliedCode && (
              <p role="status" className="mt-2 text-[11px] text-gold">
                Promo applied — {Math.round(rate * 100)}% off your order ✦
              </p>
            )}
            {promoError && (
              <p role="alert" className="mt-2 text-[11px] text-bordeaux-soft">
                {promoError}
              </p>
            )}

            <dl className="mt-6 flex flex-col gap-3 border-t border-white/10 pt-6 text-sm">
              <Row label="Subtotal" value={formatPrice(subtotal)} />
              {discount > 0 && (
                <Row label="Discount" value={`−${formatPrice(discount)}`} accent />
              )}
              <Row
                label="Shipping"
                value={shipping === 0 ? "Complimentary" : formatPrice(shipping)}
              />
              <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-4">
                <span className="font-display text-lg text-cream">Total</span>
                <span className="font-display text-2xl text-cream">
                  {formatPrice(total)}
                </span>
              </div>
            </dl>

            {/* Was a <button> with no handler — a dead end. It now goes to the
                real checkout, where the server reprices everything. */}
            <Link
              href="/checkout"
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-cream py-4 font-sans-luxe text-xs uppercase tracking-wide-luxe text-noir transition-colors hover:bg-gold"
            >
              <FiLock size={14} /> Secure checkout
            </Link>
            <p className="mt-4 text-center text-[11px] text-ash">
              Taxes calculated at checkout. We accept all major cards & Apple Pay.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <dt className="text-mist">{label}</dt>
      <dd className={accent ? "text-gold" : "text-cream"}>{value}</dd>
    </div>
  );
}
