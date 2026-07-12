"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { HiXMark } from "react-icons/hi2";
import { useCart, useUI } from "@/store/useStore";
import { cn, findVariant, formatPrice } from "@/lib/utils";
import Stars from "./Stars";

export default function QuickView() {
  const product = useUI((s) => s.quickView);
  const close = () => setQuickView(null);
  const setQuickView = useUI((s) => s.setQuickView);
  const add = useCart((s) => s.add);

  const [imgIndex, setImgIndex] = useState(0);
  const [size, setSize] = useState<string | null>(null);
  const [color, setColor] = useState<string | null>(null);

  return (
    <AnimatePresence onExitComplete={() => setImgIndex(0)}>
      {product && (
        <motion.div
          className="fixed inset-0 z-[120] flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div
            className="absolute inset-0 bg-noir/80 backdrop-blur-md"
            onClick={close}
          />
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 grid max-h-[90vh] w-full max-w-4xl grid-cols-1 overflow-hidden rounded-3xl border border-white/10 bg-ink/95 shadow-luxe md:grid-cols-2"
          >
            <button
              onClick={close}
              aria-label="Close"
              className="absolute right-4 top-4 z-20 grid h-10 w-10 place-items-center rounded-full glass text-cream transition-colors hover:text-gold"
            >
              <HiXMark size={20} />
            </button>

            {/* Gallery */}
            <div className="relative aspect-[3/4] bg-charcoal md:aspect-auto">
              <Image
                key={imgIndex}
                src={product.images[imgIndex]}
                alt={product.name}
                fill
                sizes="(max-width:768px) 100vw, 400px"
                className="object-cover"
              />
              <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-2">
                {product.images.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setImgIndex(i)}
                    aria-label={`View image ${i + 1}`}
                    className={cn(
                      "h-1.5 rounded-full transition-all",
                      i === imgIndex ? "w-6 bg-gold" : "w-1.5 bg-cream/40",
                    )}
                  />
                ))}
              </div>
            </div>

            {/* Details */}
            <div className="flex flex-col gap-5 overflow-y-auto p-7 md:p-9">
              <div className="flex flex-col gap-2">
                <span className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-gold">
                  {product.brand}
                </span>
                <h2 className="font-display text-3xl text-cream">{product.name}</h2>
                <div className="flex items-center gap-2">
                  <Stars rating={product.rating} />
                  <span className="text-xs text-ash">
                    {product.rating} · {product.reviewCount} reviews
                  </span>
                </div>
              </div>

              <div className="flex items-baseline gap-3">
                <span className="font-display text-2xl text-cream">
                  {formatPrice(product.price, product.currency)}
                </span>
                {product.compareAtPrice && (
                  <span className="text-sm text-ash line-through">
                    {formatPrice(product.compareAtPrice, product.currency)}
                  </span>
                )}
              </div>

              <p className="text-sm leading-relaxed text-mist">
                {product.description}
              </p>

              {/* Colors */}
              <div className="flex flex-col gap-2">
                <span className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
                  Colour {color ? `— ${color}` : ""}
                </span>
                <div className="flex gap-2">
                  {product.colors.map((c) => (
                    <button
                      key={c.name}
                      onClick={() => setColor(c.name)}
                      title={c.name}
                      className={cn(
                        "h-7 w-7 rounded-full ring-1 ring-white/20 transition-all",
                        color === c.name &&
                          "ring-2 ring-gold ring-offset-2 ring-offset-ink",
                      )}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              </div>

              {/* Sizes */}
              <div className="flex flex-col gap-2">
                <span className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
                  Size {size ? `— ${size}` : ""}
                </span>
                <div className="flex flex-wrap gap-2">
                  {product.sizes.map((s) => (
                    <button
                      key={s}
                      onClick={() => setSize(s)}
                      className={cn(
                        "min-w-11 rounded-full border px-3 py-2 font-sans-luxe text-xs transition-colors",
                        size === s
                          ? "border-gold bg-gold text-noir"
                          : "border-white/20 text-cream hover:border-cream",
                      )}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-auto flex flex-col gap-3 pt-2">
                <button
                  onClick={() => {
                    const chosenSize = size ?? product.sizes[0] ?? "";
                      const chosenColor = color ?? product.colors[0]?.name ?? "";
                      const variant = findVariant(product, chosenSize, chosenColor);
                      // Not a sellable combination — never add a line the server
                      // could not price.
                      if (!variant) return;

                      add({
                        variantId: variant.id,
                        productId: product.id,
                      slug: product.slug,
                      name: product.name,
                      brand: product.brand,
                      image: product.images[0],
                      price: product.price,
                      size: size ?? product.sizes[0],
                      color: color ?? product.colors[0]?.name ?? "Default",
                    });
                    close();
                  }}
                  className="h-13 w-full rounded-full bg-cream py-4 font-sans-luxe text-xs uppercase tracking-wide-luxe text-noir transition-colors hover:bg-gold"
                >
                  Add to bag
                </button>
                <Link
                  href={`/product/${product.slug}`}
                  onClick={close}
                  className="text-center font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-mist underline-offset-4 hover:text-gold hover:underline"
                >
                  View full details
                </Link>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
