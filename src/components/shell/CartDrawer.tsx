"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { PiMinusLight, PiPlusLight, PiXLight } from "react-icons/pi";
import { useCart } from "@/store/useStore";
import { formatPrice } from "@/lib/utils";
import { pageLenis } from "@/lib/lenis";
import { useFocusTrap } from "@/hooks/useFocusTrap";
import Button from "@/components/ui/Button";

const ease = [0.16, 1, 0.3, 1] as const;

/** Matches the server's FREE_DELIVERY_THRESHOLD (৳5,000, in whole taka). */
const FREE_DELIVERY_AT = 5000;

/**
 * The shopping bag: a walnut drawer sliding in from the right over a
 * dimmed page. The backdrop is static while open, so the frost here is
 * genuinely free — nothing behind it moves.
 */
export default function CartDrawer() {
  const { lines, isOpen, close, setQuantity, remove } = useCart();
  const panelRef = useRef<HTMLElement>(null);
  useFocusTrap(panelRef, isOpen);
  const subtotal = lines.reduce((n, l) => n + l.price * l.quantity, 0);
  const remaining = Math.max(0, FREE_DELIVERY_AT - subtotal);

  useEffect(() => {
    if (!isOpen) return;
    document.documentElement.style.overflow = "hidden";
    pageLenis()?.stop();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.style.overflow = "";
      pageLenis()?.start();
      window.removeEventListener("keydown", onKey);
    };
  }, [isOpen, close]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[160]" role="dialog" aria-modal="true" aria-label="Shopping bag">
          <motion.button
            type="button"
            aria-label="Close shopping bag"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            onClick={close}
            className="absolute inset-0 bg-scrim/70"
          />

          <motion.aside
            ref={panelRef}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.6, ease }}
            className="frost grain absolute inset-y-0 right-0 flex w-full max-w-[430px] flex-col"
          >
            <div className="flex items-center justify-between border-b border-cream/10 px-7 py-6">
              <div>
                <h2 className="font-display text-2xl font-light text-cream">Your Bag</h2>
                <p className="mt-1 font-sans-luxe text-[9px] uppercase tracking-luxe text-gold">
                  {lines.length === 0 ? "Awaiting its first piece" : `${lines.length} selection${lines.length > 1 ? "s" : ""}`}
                </p>
              </div>
              <button
                type="button"
                onClick={close}
                aria-label="Close"
                className="rounded-full p-2 text-fog transition-colors hover:text-gold-soft"
              >
                <PiXLight className="h-6 w-6" />
              </button>
            </div>

            {lines.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-8 px-10 text-center">
                <p className="font-display text-xl font-light italic text-mist">
                  “Elegance is the only beauty that never fades.”
                </p>
                <Button variant="outline" onClick={close}>
                  Continue Browsing
                </Button>
              </div>
            ) : (
              <>
                <ul className="flex-1 divide-y divide-cream/8 overflow-y-auto px-7">
                  {lines.map((l) => (
                    <li key={l.id} className="flex gap-5 py-6">
                      <Link
                        href={`/product/${l.slug}`}
                        onClick={close}
                        className="relative block h-28 w-22 shrink-0 overflow-hidden rounded-lg bg-charcoal"
                      >
                        <Image
                          src={l.image}
                          alt={l.name}
                          fill
                          sizes="88px"
                          className="object-cover"
                        />
                      </Link>
                      <div className="flex min-w-0 flex-1 flex-col">
                        <div className="flex items-start justify-between gap-3">
                          <Link
                            href={`/product/${l.slug}`}
                            onClick={close}
                            className="font-display text-[17px] font-light leading-snug text-cream transition-colors hover:text-gold-soft"
                          >
                            {l.name}
                          </Link>
                          <button
                            type="button"
                            onClick={() => remove(l.id)}
                            aria-label={`Remove ${l.name}`}
                            className="p-1 text-ash transition-colors hover:text-bordeaux-soft"
                          >
                            <PiXLight className="h-4 w-4" />
                          </button>
                        </div>
                        <p className="mt-1 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
                          {l.size} · {l.color}
                        </p>
                        <div className="mt-auto flex items-center justify-between pt-3">
                          <div className="flex items-center rounded-full border border-cream/15">
                            <button
                              type="button"
                              onClick={() => setQuantity(l.id, l.quantity - 1)}
                              aria-label="Decrease quantity"
                              className="p-2 text-fog transition-colors hover:text-gold-soft"
                            >
                              <PiMinusLight className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-7 text-center font-sans-luxe text-xs text-cream">
                              {l.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => setQuantity(l.id, l.quantity + 1)}
                              disabled={l.quantity >= Math.min(l.available ?? 10, 10)}
                              aria-label={
                                l.quantity >= Math.min(l.available ?? 10, 10)
                                  ? "Maximum available quantity reached"
                                  : "Increase quantity"
                              }
                              className="p-2 text-fog transition-colors hover:text-gold-soft disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              <PiPlusLight className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <span className="font-sans-luxe text-sm text-pearl">
                            {formatPrice(l.price * l.quantity)}
                          </span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="pb-safe border-t border-cream/10 px-7 pt-5">
                  {remaining > 0 ? (
                    <p className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-mist">
                      {formatPrice(remaining)} away from complimentary delivery
                    </p>
                  ) : (
                    <p className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-gold">
                      Complimentary delivery on this order
                    </p>
                  )}
                  <div className="mt-4 flex items-baseline justify-between">
                    <span className="font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-mist">
                      Subtotal
                    </span>
                    <span className="font-display text-2xl font-light text-cream">
                      {formatPrice(subtotal)}
                    </span>
                  </div>
                  <p className="mt-1 text-right font-sans-luxe text-[9px] uppercase tracking-wide-luxe text-ash">
                    Delivery calculated at checkout
                  </p>
                  <div className="mt-5 pb-2">
                    <Button href="/checkout" size="lg" className="w-full" onClick={close}>
                      Proceed to Checkout
                    </Button>
                  </div>
                </div>
              </>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
