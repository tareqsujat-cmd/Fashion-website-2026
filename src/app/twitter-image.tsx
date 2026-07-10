/**
 * Twitter/X share card — reuses the Open Graph image so both stay in sync.
 * (Most crawlers fall back to og:image, but an explicit twitter:image plus the
 * `summary_large_image` card set in layout metadata is the reliable pairing.)
 */
export { default, alt, size, contentType } from "./opengraph-image";
