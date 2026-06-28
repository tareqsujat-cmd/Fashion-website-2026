import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { unsplashFor } from "./unsplash";

/** Conditional + conflict-free className merge. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format a number as a luxury price string. */
export function formatPrice(value: number, currency = "USD") {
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

/** Clamp helper. */
export function clamp(n: number, min: number, max: number) {
  return Math.min(Math.max(n, min), max);
}

/** Map a value from one range to another. */
export function mapRange(
  n: number,
  inMin: number,
  inMax: number,
  outMin: number,
  outMax: number,
) {
  return ((n - inMin) * (outMax - outMin)) / (inMax - inMin) + outMin;
}

export function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}
