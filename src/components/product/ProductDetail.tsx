"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  HiChevronDown,
  HiOutlineTruck,
  HiOutlineArrowPath,
  HiOutlineShieldCheck,
} from "react-icons/hi2";
import { HiOutlineHeart, HiHeart } from "react-icons/hi2";
import { FiMinus, FiPlus } from "react-icons/fi";
import type { Product } from "@/lib/types";
import { cn, findVariant, formatPrice } from "@/lib/utils";
import { useCart, useWishlist, useRecentlyViewed } from "@/store/useStore";
import { useMounted } from "@/hooks/useMounted";
import { REVIEWS } from "@/lib/products";
import ProductGallery from "./ProductGallery";
import ProductCard from "@/components/ui/ProductCard";
import Stars from "@/components/ui/Stars";
import Section from "@/components/ui/Section";
import SectionHeader from "@/components/ui/SectionHeader";

export default function ProductDetail({
  product,
  related,
  priceLabel,
}: {
  product: Product;
  related: Product[];
  priceLabel: string;
}) {
  const mounted = useMounted();
  const add = useCart((s) => s.add);
  const toggleWish = useWishlist((s) => s.toggle);
  const wishlisted = useWishlist((s) => s.ids.includes(product.id));
  const pushRecent = useRecentlyViewed((s) => s.push);

  const [color, setColor] = useState(product.colors[0]?.name ?? "Default");
  const [size, setSize] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [sizeError, setSizeError] = useState(false);

  useEffect(() => {
    pushRecent(product.id);
  }, [product.id, pushRecent]);

  const requiresSize = product.sizes[0] !== "One Size";

  const handleAdd = () => {
    if (requiresSize && !size) {
      setSizeError(true);
      return;
    }
    const chosenSize = size ?? product.sizes[0] ?? "";
    const variant = findVariant(product, chosenSize, color);
    if (!variant) {
      setSizeError(true);
      return;
    }

    add(
      {
        variantId: variant.id,
        productId: product.id,
        slug: product.slug,
        name: product.name,
        brand: product.brand,
        image: product.images[0] ?? "",
        // The VARIANT's price, not the product's "from" price — an XL may
        // legitimately cost more than the cheapest size.
        price: variant.price,
        size: chosenSize,
        color,
      },
      qty,
    );
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  return (
    <>
      {/* Breadcrumb */}
      <nav className="container-luxe pt-10 text-xs text-ash">
        <ol className="flex flex-wrap items-center gap-2 font-sans-luxe uppercase tracking-wide-luxe">
          <li>
            <Link href="/" className="hover:text-cream">
              Home
            </Link>
          </li>
          <li>/</li>
          <li>
            <Link href="/shop" className="hover:text-cream">
              Shop
            </Link>
          </li>
          <li>/</li>
          <li>
            <Link
              href={`/shop?category=${product.category}`}
              className="hover:text-cream"
            >
              {product.category}
            </Link>
          </li>
          <li>/</li>
          <li className="text-cream">{product.name}</li>
        </ol>
      </nav>

      {/* Main */}
      <div className="container-luxe grid grid-cols-1 gap-12 py-10 lg:grid-cols-2 lg:gap-16">
        <ProductGallery images={product.images} name={product.name} />

        {/* Sticky purchase column */}
        <div className="lg:sticky lg:top-28 lg:h-fit">
          <div className="flex flex-col gap-6">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-sans-luxe text-[11px] uppercase tracking-luxe text-gold">
                  {product.brand}
                </span>
                {product.tags.includes("Limited") && (
                  <span className="rounded-full bg-bordeaux/80 px-3 py-1 font-sans-luxe text-[9px] uppercase tracking-wide-luxe text-cream">
                    Limited Edition
                  </span>
                )}
              </div>
              <h1 className="mt-3 font-display text-4xl leading-tight text-cream md:text-5xl">
                {product.name}
              </h1>
              <div className="mt-4 flex items-center gap-3">
                <Stars rating={product.rating} size={16} />
                <span className="text-xs text-mist">
                  {product.rating} · {product.reviewCount} reviews
                </span>
              </div>
            </div>

            <div className="flex items-baseline gap-3">
              <span className="font-display text-3xl text-cream">{priceLabel}</span>
              {product.compareAtPrice && (
                <span className="text-lg text-ash line-through">
                  {formatPrice(product.compareAtPrice, product.currency)}
                </span>
              )}
            </div>

            <p className="max-w-md text-sm leading-relaxed text-mist">
              {product.description}
            </p>

            {/* Colours */}
            <div className="flex flex-col gap-3">
              <span className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
                Colour — <span className="text-cream">{color}</span>
              </span>
              <div className="flex gap-2.5">
                {product.colors.map((c) => (
                  <button
                    key={c.name}
                    onClick={() => setColor(c.name)}
                    title={c.name}
                    aria-label={c.name}
                    className={cn(
                      "h-9 w-9 rounded-full ring-1 ring-white/20 transition-all",
                      color === c.name &&
                        "ring-2 ring-gold ring-offset-2 ring-offset-noir",
                    )}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </div>

            {/* Sizes */}
            {requiresSize && (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
                    Size {size && <span className="text-cream">— {size}</span>}
                  </span>
                  <Link
                    href="/faq"
                    className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-gold underline-offset-2 hover:underline"
                  >
                    Size guide
                  </Link>
                </div>
                <div className="flex flex-wrap gap-2">
                  {product.sizes.map((s) => (
                    <button
                      key={s}
                      onClick={() => {
                        setSize(s);
                        setSizeError(false);
                      }}
                      className={cn(
                        "min-w-12 rounded-lg border px-4 py-3 font-sans-luxe text-xs transition-colors",
                        size === s
                          ? "border-gold bg-gold text-noir"
                          : "border-white/20 text-cream hover:border-cream",
                      )}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                {sizeError && (
                  <p role="alert" className="text-[11px] text-bordeaux-soft">
                    Please select a size.
                  </p>
                )}
              </div>
            )}

            {/* Quantity + actions */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-4 rounded-full border border-white/20 px-4 py-3.5">
                <button
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="text-cream hover:text-gold"
                >
                  <FiMinus size={14} />
                </button>
                <span className="w-5 text-center font-sans-luxe text-sm text-cream">
                  {qty}
                </span>
                <button
                  onClick={() => setQty((q) => q + 1)}
                  aria-label="Increase quantity"
                  className="text-cream hover:text-gold"
                >
                  <FiPlus size={14} />
                </button>
              </div>

              <button
                onClick={handleAdd}
                data-cursor=""
                className="relative h-[52px] flex-1 overflow-hidden rounded-full bg-cream font-sans-luxe text-xs uppercase tracking-wide-luxe text-noir transition-colors hover:bg-gold"
              >
                <AnimatePresence mode="wait">
                  <motion.span
                    key={added ? "added" : "add"}
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -20, opacity: 0 }}
                    transition={{ duration: 0.25 }}
                    className="absolute inset-0 flex items-center justify-center"
                  >
                    {added ? "Added to bag ✦" : `Add to bag — ${priceLabel}`}
                  </motion.span>
                </AnimatePresence>
              </button>

              <button
                onClick={() => toggleWish(product.id)}
                aria-label="Add to wishlist"
                className="grid h-[52px] w-[52px] place-items-center rounded-full border border-white/20 text-cream transition-colors hover:border-gold hover:text-gold"
              >
                {mounted && wishlisted ? (
                  <HiHeart className="text-gold" size={20} />
                ) : (
                  <HiOutlineHeart size={20} />
                )}
              </button>
            </div>

            {/* Trust */}
            <div className="grid grid-cols-3 gap-3 border-y border-white/8 py-5">
              {[
                { icon: HiOutlineTruck, label: "Free express shipping" },
                { icon: HiOutlineArrowPath, label: "30-day returns" },
                { icon: HiOutlineShieldCheck, label: "Lifetime guarantee" },
              ].map((t) => (
                <div key={t.label} className="flex flex-col items-center gap-2 text-center">
                  <t.icon className="text-gold" size={22} />
                  <span className="font-sans-luxe text-[9px] uppercase tracking-wide-luxe text-mist">
                    {t.label}
                  </span>
                </div>
              ))}
            </div>

            {/* Accordions */}
            <div className="flex flex-col">
              <Accordion title="Details & Composition" defaultOpen>
                <ul className="flex flex-col gap-2">
                  {product.details.map((d) => (
                    <li key={d} className="flex gap-2 text-sm text-mist">
                      <span className="text-gold">—</span>
                      {d}
                    </li>
                  ))}
                </ul>
              </Accordion>
              <Accordion title="Materials & Care">
                <p className="text-sm leading-relaxed text-mist">
                  {product.materials}. {product.care}
                </p>
              </Accordion>
              <Accordion title="Shipping & Returns">
                <p className="text-sm leading-relaxed text-mist">
                  {product.shipping}
                </p>
              </Accordion>
            </div>
          </div>
        </div>
      </div>

      {/* Reviews */}
      <Section id="product-reviews">
        <SectionHeader eyebrow="Client Reviews" title="What Clients Say" />
        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {REVIEWS.slice(0, 3).map((r) => (
            <div
              key={r.id}
              className="flex flex-col gap-4 rounded-2xl border border-white/10 glass p-6"
            >
              <Stars rating={r.rating} />
              <h4 className="font-display text-lg text-cream">{r.title}</h4>
              <p className="text-sm leading-relaxed text-mist">{r.body}</p>
              <div className="mt-auto">
                <p className="font-sans-luxe text-xs uppercase tracking-wide-luxe text-cream">
                  {r.name}
                </p>
                <p className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
                  {r.location} · {r.date}
                </p>
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* Related */}
      <Section id="related">
        <SectionHeader
          eyebrow="Complete the Look"
          title="You May Also Like"
          cta={{ label: "Shop all", href: "/shop" }}
        />
        <div className="mt-12 grid grid-cols-2 gap-x-5 gap-y-10 lg:grid-cols-4">
          {related.map((p, i) => (
            <ProductCard key={p.id} product={p} index={i} />
          ))}
        </div>
      </Section>
    </>
  );
}

function Accordion({
  title,
  children,
  defaultOpen = false,
}: {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-white/8">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between py-4"
      >
        <span className="font-display text-base text-cream">{title}</span>
        <HiChevronDown
          className={cn("text-gold transition-transform", open && "rotate-180")}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="overflow-hidden"
          >
            <div className="pb-5">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
