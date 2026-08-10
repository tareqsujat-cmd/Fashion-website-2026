import type { Product } from "@/lib/types";
import ProductRail from "./ProductRail";

/**
 * The pieces the house is known for. Social proof, merchandised: a visitor
 * who cannot decide will take the crowd's word for it, and the crowd is
 * usually right about a coat.
 *
 * Only genuinely "Bestseller"-tagged pieces appear here — the list is never
 * padded out to fill the rail, because a bestseller that isn't one is a lie
 * told at the exact moment the customer decided to trust you.
 */
export default function BestSellers({ products }: { products: Product[] }) {
  return (
    <ProductRail
      eyebrow="The House Favourites"
      title="What the house is known for"
      lede="The pieces that leave fastest and come back least — worn, kept, and asked after by name."
      products={products}
      ctaHref="/shop?tag=Bestseller"
      ctaLabel="See All Bestsellers"
    />
  );
}
