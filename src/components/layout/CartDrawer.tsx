"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { HiXMark, HiMinus, HiPlus } from "react-icons/hi2";
import { FiShoppingBag } from "react-icons/fi";
import { useCart } from "@/store/useStore";
import { formatPrice } from "@/lib/utils";
import { useMounted } from "@/hooks/useMounted";

const FREE_SHIP = 500;

export default function CartDrawer() {
  const mounted = useMounted();
  const isOpen = useCart((s) => s.isOpen);
  const close = useCart((s) => s.close);
  const lines = useCart((s) => s.lines);
  const setQty = useCart((s) => s.setQuantity);
  const remove = useCart((s) => s.remove);

  const subtotal = lines.reduce((n, l) => n + l.price * l.quantity, 0);
  const remaining = Math.max(0, FREE_SHIP - subtotal);
  const progress = Math.min(100, (subtotal / FREE_SHIP) * 100);

  // Lock scroll while open
  useEffect(() => {
    if (isOpen) document.body.style.overflow = "hidden";
    else document.body.style.overflow = "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[130]"
        >
          <div
            className="absolute inset-0 bg-noir/70 backdrop-blur-sm"
            onClick={close}
          />
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col border-l border-white/10 bg-ink"
          >
            <div className="flex items-center justify-between border-b border-white/8 px-6 py-5">
              <div className="flex items-center gap-3">
                <FiShoppingBag className="text-gold" />
                <h2 className="font-display text-xl text-cream">Your Bag</h2>
                {mounted && (
                  <span className="font-sans-luxe text-xs text-ash">
                    ({lines.reduce((n, l) => n + l.quantity, 0)})
                  </span>
                )}
              </div>
              <button onClick={close} aria-label="Close cart" className="text-cream">
                <HiXMark size={24} />
              </button>
            </div>

            {/* Free shipping progress */}
            {mounted && lines.length > 0 && (
              <div className="border-b border-white/8 px-6 py-4">
                <p className="mb-2 text-center font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-fog">
                  {remaining > 0 ? (
                    <>
                      Add{" "}
                      <span className="text-gold">{formatPrice(remaining)}</span>{" "}
                      for complimentary shipping
                    </>
                  ) : (
                    <span className="text-gold">
                      You&apos;ve unlocked free shipping ✦
                    </span>
                  )}
                </p>
                <div className="h-1 overflow-hidden rounded-full bg-white/10">
                  <motion.div
                    className="h-full bg-gold"
                    animate={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Lines */}
            <div className="flex-1 overflow-y-auto px-6 py-4">
              {!mounted ? null : lines.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
                  <FiShoppingBag size={40} className="text-ash" />
                  <p className="font-display text-xl text-cream">
                    Your bag is empty
                  </p>
                  <p className="max-w-xs text-sm text-mist">
                    Discover timeless pieces crafted to last a lifetime.
                  </p>
                  <Link
                    href="/shop"
                    onClick={close}
                    className="mt-2 rounded-full bg-cream px-7 py-3 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-noir hover:bg-gold"
                  >
                    Explore the collection
                  </Link>
                </div>
              ) : (
                <ul className="flex flex-col gap-5">
                  {lines.map((l) => (
                    <motion.li
                      key={l.id}
                      layout
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      className="flex gap-4"
                    >
                      <Link
                        href={`/product/${l.slug}`}
                        onClick={close}
                        className="relative aspect-[3/4] w-20 shrink-0 overflow-hidden rounded-lg bg-charcoal"
                      >
                        <Image
                          src={l.image}
                          alt={l.name}
                          fill
                          sizes="80px"
                          className="object-cover"
                        />
                      </Link>
                      <div className="flex flex-1 flex-col">
                        <div className="flex justify-between gap-2">
                          <div>
                            <p className="font-display text-sm leading-tight text-cream">
                              {l.name}
                            </p>
                            <p className="mt-0.5 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
                              {l.color} · {l.size}
                            </p>
                          </div>
                          <button
                            onClick={() => remove(l.id)}
                            aria-label="Remove"
                            className="h-fit text-ash hover:text-cream"
                          >
                            <HiXMark size={16} />
                          </button>
                        </div>
                        <div className="mt-auto flex items-center justify-between pt-2">
                          <div className="flex items-center gap-3 rounded-full border border-white/15 px-3 py-1.5">
                            <button
                              onClick={() => setQty(l.id, l.quantity - 1)}
                              aria-label="Decrease"
                              className="text-cream hover:text-gold"
                            >
                              <HiMinus size={12} />
                            </button>
                            <span className="w-4 text-center font-sans-luxe text-xs text-cream">
                              {l.quantity}
                            </span>
                            <button
                              onClick={() => setQty(l.id, l.quantity + 1)}
                              aria-label="Increase"
                              className="text-cream hover:text-gold"
                            >
                              <HiPlus size={12} />
                            </button>
                          </div>
                          <span className="font-display text-sm text-cream">
                            {formatPrice(l.price * l.quantity)}
                          </span>
                        </div>
                      </div>
                    </motion.li>
                  ))}
                </ul>
              )}
            </div>

            {/* Footer */}
            {mounted && lines.length > 0 && (
              <div className="border-t border-white/8 px-6 py-5 pb-safe">
                <div className="mb-4 flex items-center justify-between">
                  <span className="font-sans-luxe text-xs uppercase tracking-wide-luxe text-mist">
                    Subtotal
                  </span>
                  <span className="font-display text-2xl text-cream">
                    {formatPrice(subtotal)}
                  </span>
                </div>
                <p className="mb-4 text-center text-[11px] text-ash">
                  Taxes and duties calculated at checkout.
                </p>
                <Link
                  href="/cart"
                  onClick={close}
                  className="block w-full rounded-full bg-cream py-4 text-center font-sans-luxe text-xs uppercase tracking-wide-luxe text-noir transition-colors hover:bg-gold"
                >
                  Proceed to checkout
                </Link>
                <button
                  onClick={close}
                  className="mt-3 w-full text-center font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-mist hover:text-cream"
                >
                  Continue shopping
                </button>
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
