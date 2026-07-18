import Link from "next/link";
import Image from "next/image";
import type { Product } from "@/lib/types";
import { cn, formatPrice } from "@/lib/utils";
import WishlistHeart from "./WishlistHeart";

/**
 * The editorial product card: a tall photograph on a walnut bed, a serif
 * name, a quiet price. On hover the second frame crossfades in and the
 * image breathes — transform/opacity only, composited.
 *
 * Badges are whisper-quiet: gold for New/Limited, oxblood for Sale.
 */
export default function ProductCard({
  product,
  priority = false,
  sizes = "(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw",
  className,
}: {
  product: Product;
  priority?: boolean;
  sizes?: string;
  className?: string;
}) {
  const [front, back] = product.images;
  const badge = product.tags.includes("Limited")
    ? "Limited"
    : product.tags.includes("New")
      ? "New"
      : product.tags.includes("Sale")
        ? "Sale"
        : null;

  return (
    <Link
      href={`/product/${product.slug}`}
      className={cn("group block", className)}
      aria-label={`${product.name} — ${formatPrice(product.price)}`}
      data-cursor="view"
    >
      <div className="card-luxe relative overflow-hidden rounded-2xl border border-transparent bg-charcoal shadow-card group-hover:border-gold/20">
        <div className="relative aspect-[3/4]">
          {front && (
            <Image
              src={front}
              alt={product.name}
              fill
              sizes={sizes}
              priority={priority}
              className="object-cover transition-all duration-1000 [transition-timing-function:var(--ease-luxe)] group-hover:scale-[1.05]"
            />
          )}
          {back && (
            <Image
              src={back}
              alt=""
              fill
              sizes={sizes}
              className="object-cover opacity-0 transition-all duration-1000 [transition-timing-function:var(--ease-luxe)] group-hover:scale-[1.05] group-hover:opacity-100"
            />
          )}
          {/* A breath of shadow at the foot, for the caption's sake. */}
          <div className="absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-scrim/45 to-transparent opacity-0 transition-opacity duration-700 group-hover:opacity-100" />
          {/* Light sweeping the glass on hover. */}
          <div aria-hidden className="card-sheen" />
        </div>

        {badge && (
          <span
            className={cn(
              "absolute left-4 top-4 rounded-full px-3.5 py-1.5 font-sans-luxe text-[9px] uppercase tracking-wide-luxe",
              badge === "Sale"
                ? "bg-bordeaux text-cream"
                : "glass text-gold-soft",
            )}
          >
            {badge}
          </span>
        )}

        {!product.inStock && (
          <span className="absolute bottom-4 left-4 rounded-full bg-scrim/70 px-3.5 py-1.5 font-sans-luxe text-[9px] uppercase tracking-wide-luxe text-mist">
            Sold Out
          </span>
        )}

        <WishlistHeart
          productId={product.id}
          className="absolute right-4 top-4 opacity-0 transition-opacity duration-500 focus-visible:opacity-100 group-hover:opacity-100 aria-pressed:opacity-100"
        />
      </div>

      <div className="mt-5 flex items-start justify-between gap-4 px-1">
        <div className="min-w-0">
          <p className="font-sans-luxe text-[9px] uppercase tracking-luxe text-gold">
            {product.category}
          </p>
          <h3 className="mt-1.5 truncate font-display text-xl font-light text-cream transition-colors duration-300 group-hover:text-gold-soft">
            {product.name}
          </h3>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-sans-luxe text-sm text-pearl">
            {formatPrice(product.price)}
          </p>
          {product.compareAtPrice && (
            <p className="mt-0.5 font-sans-luxe text-xs text-ash line-through">
              {formatPrice(product.compareAtPrice)}
            </p>
          )}
        </div>
      </div>
    </Link>
  );
}
