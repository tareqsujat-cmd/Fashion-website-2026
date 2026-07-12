import type { ProductVariantLite } from "./types";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { unsplashFor } from "./unsplash";

/** Conditional + conflict-free className merge. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format a number as a luxury price string. */
/**
 * Format a price in major units (whole taka) for display.
 *
 * The ৳ symbol is prepended by hand rather than using Intl's `style: "currency"`,
 * because `Intl.NumberFormat(locale, { currency: "BDT" })` renders **"BDT 10,700"**
 * in every English locale — not "৳10,700". (The `bn-BD` locale does produce ৳,
 * but in Bengali numerals: "১০,৭০০৳".) Neither is what a luxury English-language
 * storefront should show, so the symbol is ours to place.
 */
export function formatPrice(value: number, currency = "BDT") {
  if (currency === "BDT") {
    return `৳${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

/**
 * Deterministic image URL for a given seed. Backed by a curated pool of real
 * fashion photography (Unsplash) cropped to the requested dimensions, so the
 * same seed always yields the same image across SSR and the client.
 */
export function img(seed: string | number, w = 900, h = 1200) {
  return unsplashFor(String(seed), w, h);
}

/** Format seconds as m:ss (used by the audio player). */
export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/**
 * URL-safe slug.
 *
 * The NFD normalise + combining-mark strip is what makes accents survive:
 * without it, "Étienne" lowercases to "étienne", the `é` fails `[^a-z0-9]` and
 * is replaced by a hyphen, and the slug becomes `tienne-relaxed-blazer` —
 * a mangled word and a broken-looking URL.
 */
export function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .normalize("NFD") // é → e + combining acute
    .replace(/[̀-ͯ]/g, "") // drop the combining marks
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

/**
 * Resolve the sellable variant for a chosen size + colour.
 *
 * You buy a VARIANT, not a product plus some attributes. The cart must carry the
 * id that checkout will price by, so every "add to bag" has to resolve one —
 * and if it cannot, the item genuinely is not purchasable in that combination
 * and the button must say so rather than adding something meaningless.
 */
export function findVariant(
  product: { variants: ProductVariantLite[] },
  size: string,
  colorName: string,
): ProductVariantLite | null {
  return (
    product.variants.find((v) => v.size === size && v.colorName === colorName) ??
    null
  );
}
