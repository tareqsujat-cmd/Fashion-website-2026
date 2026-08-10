"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PiGiftLight, PiPhoneLight, PiTruckLight } from "react-icons/pi";
import type { Product, Review } from "@/lib/types";
import { cn, findVariant, formatPrice } from "@/lib/utils";
import { useCart } from "@/store/useStore";
import Button from "@/components/ui/Button";
import WishlistHeart from "./WishlistHeart";

/**
 * The purchase panel. You buy a VARIANT — a real garment in a real size and
 * colour with its own stock — so the panel's whole job is resolving one and
 * refusing gracefully when it cannot. Price follows the resolved variant,
 * not the product headline.
 */
export default function PurchasePanel({
  product,
  reviews = [],
}: {
  product: Product;
  /** House-level client voices, passed from the server so the client
      bundle never carries the whole static catalogue module. */
  reviews?: Review[];
}) {
  const router = useRouter();
  const add = useCart((s) => s.add);
  const [colorName, setColorName] = useState(product.colors[0]?.name ?? "");
  const [size, setSize] = useState<string | null>(null);

  const variant = useMemo(
    () => (size ? findVariant(product, size, colorName) : null),
    [product, size, colorName],
  );

  const price = variant?.price ?? product.price;
  const canBuy = !!variant && variant.available > 0;

  const addToBag = () => {
    if (!variant || !size) return;
    add({
      variantId: variant.id,
      productId: product.id,
      slug: product.slug,
      name: product.name,
      brand: product.brand,
      image: product.images[0] ?? "",
      price: variant.price,
      size,
      color: colorName,
      available: variant.available,
    });
  };

  return (
    <div className="flex flex-col">
      <p className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
        {product.brand} · {product.category}
      </p>
      <div className="mt-4 flex items-start justify-between gap-6">
        <h1 className="font-display text-4xl font-light leading-[1.05] text-cream md:text-5xl">
          {product.name}
        </h1>
        <WishlistHeart productId={product.id} size="lg" className="mt-2 shrink-0" />
      </div>

      <div className="mt-5 flex items-baseline gap-4">
        <p className="font-display text-3xl font-light text-pearl">
          {formatPrice(price)}
        </p>
        {product.compareAtPrice && (
          <p className="font-sans-luxe text-base text-ash line-through">
            {formatPrice(product.compareAtPrice)}
          </p>
        )}
      </div>

      {product.reviewCount > 0 && (
        <p className="mt-3 flex items-center gap-2 font-sans-luxe text-[11px] tracking-wide-luxe text-mist">
          <span aria-hidden className="text-gold">
            ★
          </span>
          {product.rating.toFixed(1)} · {product.reviewCount} client notes
        </p>
      )}

      <p className="mt-6 max-w-lg text-[15px] leading-relaxed text-mist">
        {product.description}
      </p>

      {/* Colour */}
      {product.colors.length > 0 && (
        <fieldset className="mt-9">
          <legend className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-fog">
            Colour — <span className="text-cream">{colorName}</span>
          </legend>
          <div className="mt-4 flex gap-3.5">
            {product.colors.map((c) => (
              <button
                key={c.name}
                type="button"
                aria-label={c.name}
                aria-pressed={colorName === c.name}
                onClick={() => setColorName(c.name)}
                className={cn(
                  "h-9 w-9 rounded-full border transition-all duration-300",
                  colorName === c.name
                    ? "border-gold ring-1 ring-gold ring-offset-4 ring-offset-noir"
                    : "border-cream/25 hover:border-cream/60",
                )}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
        </fieldset>
      )}

      {/* Size */}
      {product.sizes.length > 0 && (
        <fieldset className="mt-8">
          <legend className="flex w-full items-baseline justify-between font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-fog">
            Size
            <Link
              href="/faq"
              className="normal-case tracking-wide-luxe text-gold underline-offset-4 transition-colors hover:text-gold-soft hover:underline"
            >
              Size guide
            </Link>
          </legend>
          <div className="mt-4 flex flex-wrap gap-3">
            {product.sizes.map((s) => {
              const v = findVariant(product, s, colorName);
              const gone = !v || v.available <= 0;
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={size === s}
                  disabled={gone}
                  onClick={() => setSize(s)}
                  className={cn(
                    "min-w-14 rounded-full border px-5 py-2.5 font-sans-luxe text-[11px] uppercase tracking-wide-luxe transition-all duration-300",
                    gone && "cursor-not-allowed opacity-30 line-through",
                    size === s
                      ? "border-gold bg-gold/10 text-gold-soft"
                      : !gone && "border-cream/20 text-fog hover:border-cream/50 hover:text-cream",
                  )}
                >
                  {s}
                </button>
              );
            })}
          </div>
          {variant && variant.available > 0 && variant.available <= 3 && (
            <p className="mt-3 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-gold-soft">
              Only {variant.available} remaining in this size
            </p>
          )}
        </fieldset>
      )}

      {/* Actions */}
      <div className="mt-10 flex flex-col gap-4">
        <Button
          size="lg"
          disabled={!canBuy}
          onClick={addToBag}
          className="w-full"
        >
          {size === null
            ? "Select a Size"
            : canBuy
              ? "Add to Bag"
              : "Sold Out in This Size"}
        </Button>
        <Button
          variant="outline"
          size="lg"
          disabled={!canBuy}
          onClick={() => {
            addToBag();
            router.push("/checkout");
          }}
          className="w-full"
        >
          Buy It Now
        </Button>
      </div>

      {/* The assurance strip: the three questions every Bangladeshi shopper
          asks, answered at the click. COD is named in Bangla on purpose —
          it is the phrase the eye scans for. */}
      <div className="mt-8 rounded-2xl border border-gold/25 bg-gold/5 px-6 py-5">
        <p className="font-sans-luxe text-[13px] tracking-wide text-gold-soft">
          ক্যাশ অন ডেলিভারি — pay at your door, at any order value
        </p>
        <p className="mt-2 font-sans-luxe text-[10px] uppercase leading-relaxed tracking-wide-luxe text-mist">
          ৳80 delivery nationwide · complimentary over ৳5,000 · 7-day returns
        </p>
      </div>

      {/* Assurances */}
      <ul className="mt-6 grid grid-cols-3 gap-4 border-y border-cream/8 py-6">
        {(
          [
            [PiTruckLight, "Dhaka 1–2 days · nationwide 2–4"],
            [PiPhoneLight, "Confirmed by phone before dispatch"],
            [PiGiftLight, "Signature gift packaging"],
          ] as const
        ).map(([Icon, label]) => (
          <li key={label} className="flex flex-col items-center gap-3 text-center">
            <Icon aria-hidden className="h-6 w-6 text-gold" />
            <span className="font-sans-luxe text-[9px] uppercase leading-relaxed tracking-wide-luxe text-mist">
              {label}
            </span>
          </li>
        ))}
      </ul>

      {/* Dossier */}
      <div className="mt-2 divide-y divide-cream/8">
        {(
          [
            ["Details & Composition", product.materials],
            ["Care", product.care],
            ["Delivery & Returns", product.shipping],
          ] as const
        )
          .filter(([, body]) => !!body)
          .map(([label, body]) => (
            <details key={label} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-fog transition-colors hover:text-cream [&::-webkit-details-marker]:hidden">
                {label}
                <span
                  aria-hidden
                  className="text-gold transition-transform duration-500 [transition-timing-function:var(--ease-luxe)] group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="mt-4 text-sm leading-relaxed text-mist">{body}</p>
            </details>
          ))}

        {reviews.length > 0 && (
          <details className="group py-5">
            <summary className="flex cursor-pointer list-none items-center justify-between font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-fog transition-colors hover:text-cream [&::-webkit-details-marker]:hidden">
              What People Are Saying
              <span
                aria-hidden
                className="text-gold transition-transform duration-500 [transition-timing-function:var(--ease-luxe)] group-open:rotate-45"
              >
                +
              </span>
            </summary>
            {/* Honest framing: these are voices about the BRAND, not
                fabricated per-garment reviews. */}
            <p className="mt-4 font-sans-luxe text-[9px] uppercase tracking-wide-luxe text-ash">
              From people who wear Tareq &amp; Co
            </p>
            <ul className="mt-4 space-y-5">
              {reviews.map((r) => (
                <li key={r.id} className="border-l-2 border-gold/30 pl-4">
                  <p className="text-sm leading-relaxed text-mist">“{r.body}”</p>
                  <p className="mt-2 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-fog">
                    {r.name} · {r.location}
                  </p>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </div>
  );
}
