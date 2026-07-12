"use client";

import Image from "next/image";
import Link from "next/link";
import { memo } from "react";
import { motion } from "motion/react";
import { HiOutlineHeart, HiHeart } from "react-icons/hi2";
import { FiEye, FiShoppingBag } from "react-icons/fi";
import type { Product } from "@/lib/types";
import { cn, findVariant, formatPrice } from "@/lib/utils";
import { useCart, useUI, useWishlist } from "@/store/useStore";
import { useMounted } from "@/hooks/useMounted";
import Badge from "./Badge";
import Stars from "./Stars";

interface ProductCardProps {
  product: Product;
  index?: number;
  layout?: "grid" | "list";
  priority?: boolean;
}

function ProductCard({
  product,
  index = 0,
  layout = "grid",
  priority = false,
}: ProductCardProps) {
  const mounted = useMounted();
  const wishlisted = useWishlist((s) => s.ids.includes(product.id));
  const toggleWish = useWishlist((s) => s.toggle);
  const addToCart = useCart((s) => s.add);
  const setQuickView = useUI((s) => s.setQuickView);

  const discount = product.compareAtPrice
    ? Math.round((1 - product.price / product.compareAtPrice) * 100)
    : 0;

  const quickAdd = () => {
    const size = product.sizes[Math.min(1, product.sizes.length - 1)] ?? "";
    const color = product.colors[0]?.name ?? "";
    const variant = findVariant(product, size, color);
    // No variant means that size/colour combination is not sellable. Adding a
    // line the server could not price would only fail later, at checkout.
    if (!variant) return;

    addToCart({
      variantId: variant.id,
      productId: product.id,
      slug: product.slug,
      name: product.name,
      brand: product.brand,
      image: product.images[0] ?? "",
      price: variant.price,
      size,
      color,
    });
  };

  if (layout === "list") {
    return (
      <motion.article
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.6, delay: (index % 6) * 0.05 }}
        className="group grid grid-cols-[120px_1fr] gap-6 border-b border-white/8 py-6 sm:grid-cols-[180px_1fr]"
      >
        <Link
          href={`/product/${product.slug}`}
          className="relative aspect-[3/4] overflow-hidden rounded-xl bg-charcoal"
          data-cursor="View"
        >
          <Image
            src={product.images[0]}
            alt={product.name}
            fill
            sizes="180px"
            className="object-cover transition-transform duration-700 group-hover:scale-105"
          />
        </Link>
        <div className="flex flex-col justify-between">
          <div className="flex flex-col gap-2">
            <span className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-gold">
              {product.brand}
            </span>
            <Link href={`/product/${product.slug}`}>
              <h3 className="font-display text-xl text-cream md:text-2xl">
                {product.name}
              </h3>
            </Link>
            <Stars rating={product.rating} className="mt-1" />
            <p className="mt-2 max-w-md text-sm leading-relaxed text-mist line-clamp-2">
              {product.description}
            </p>
          </div>
          <div className="mt-4 flex items-center justify-between">
            <PriceTag product={product} />
            <button
              onClick={quickAdd}
              data-cursor="Add"
              className="inline-flex items-center gap-2 rounded-full border border-white/20 px-5 py-2.5 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-cream transition-colors hover:bg-cream hover:text-noir"
            >
              <FiShoppingBag /> Add to bag
            </button>
          </div>
        </div>
      </motion.article>
    );
  }

  return (
    <motion.article
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.7, delay: (index % 4) * 0.08, ease: [0.16, 1, 0.3, 1] }}
      className="group relative flex flex-col"
    >
      <div className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-charcoal shadow-[0_20px_50px_-30px_rgba(0,0,0,0.8)]">
        {/* Primary + swap image */}
        <Link
          href={`/product/${product.slug}`}
          className="absolute inset-0"
          data-cursor="View"
        >
          <Image
            src={product.images[0]}
            alt={product.name}
            fill
            priority={priority}
            sizes="(max-width:768px) 50vw, 25vw"
            className="object-cover transition-[transform,opacity] duration-[900ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105 group-hover:opacity-0"
          />
          <Image
            src={product.images[1] ?? product.images[0]}
            alt={`${product.name} alternate view`}
            fill
            sizes="(max-width:768px) 50vw, 25vw"
            className="object-cover opacity-0 transition-[transform,opacity] duration-[900ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-110 group-hover:opacity-100"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-noir/50 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
        </Link>

        {/* Badges */}
        <div className="pointer-events-none absolute left-3 top-3 flex flex-col gap-1.5">
          {product.tags.slice(0, 2).map((t) => (
            <Badge key={t} tag={t} />
          ))}
          {discount > 0 && (
            <span className="inline-flex w-fit items-center rounded-full bg-bordeaux px-3 py-1 font-sans-luxe text-[9px] uppercase tracking-wide-luxe text-cream">
              −{discount}%
            </span>
          )}
        </div>

        {/* Wishlist */}
        <button
          onClick={() => toggleWish(product.id)}
          aria-label="Add to wishlist"
          data-cursor=""
          className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full glass text-cream transition-all duration-300 hover:scale-110 hover:text-gold"
        >
          {mounted && wishlisted ? (
            <HiHeart className="text-gold" size={18} />
          ) : (
            <HiOutlineHeart size={18} />
          )}
        </button>

        {/* Hover action bar */}
        <div className="absolute inset-x-3 bottom-3 flex translate-y-4 gap-2 opacity-0 transition-[transform,opacity] duration-500 group-hover:translate-y-0 group-hover:opacity-100">
          <button
            onClick={quickAdd}
            data-cursor="Add"
            className="flex flex-1 items-center justify-center gap-2 rounded-full bg-cream py-3 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-noir transition-colors hover:bg-gold"
          >
            <FiShoppingBag size={13} /> Add to bag
          </button>
          <button
            onClick={() => setQuickView(product)}
            aria-label="Quick view"
            data-cursor="View"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full glass text-cream transition-colors hover:bg-cream hover:text-noir"
          >
            <FiEye size={16} />
          </button>
        </div>
      </div>

      {/* Meta */}
      <div className="mt-4 flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-gold">
            {product.brand}
          </span>
          <Link href={`/product/${product.slug}`}>
            <h3 className="font-display text-lg leading-tight text-cream transition-colors group-hover:text-gold-soft">
              {product.name}
            </h3>
          </Link>
          <div className="mt-1 flex items-center gap-2">
            <Stars rating={product.rating} size={12} />
            <span className="font-sans-luxe text-[10px] text-ash">
              ({product.reviewCount})
            </span>
          </div>
        </div>
        <PriceTag product={product} align="right" />
      </div>

      {/* Color dots */}
      <div className="mt-3 flex items-center gap-1.5">
        {product.colors.map((c) => (
          <span
            key={c.name}
            title={c.name}
            className="h-3 w-3 rounded-full ring-1 ring-white/20"
            style={{ backgroundColor: c.hex }}
          />
        ))}
      </div>
    </motion.article>
  );
}

function PriceTag({
  product,
  align = "left",
}: {
  product: Product;
  align?: "left" | "right";
}) {
  return (
    <div className={cn("flex flex-col", align === "right" && "items-end")}>
      <span className="font-display text-lg text-cream">
        {formatPrice(product.price, product.currency)}
      </span>
      {product.compareAtPrice && (
        <span className="font-body text-xs text-ash line-through">
          {formatPrice(product.compareAtPrice, product.currency)}
        </span>
      )}
    </div>
  );
}

// Product data is static, so memoizing prevents needless re-renders of the
// whole grid when a parent (shop filters, store updates) re-renders.
export default memo(ProductCard);
