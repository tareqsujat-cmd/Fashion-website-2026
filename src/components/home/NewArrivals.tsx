import type { Product } from "@/lib/types";
import ProductRail from "./ProductRail";

/**
 * The season's freshest pieces, hung on a rail directly beneath the
 * wardrobe — so a first-time visitor sees what the house sells, and for how
 * much, within the first scroll.
 */
export default function NewArrivals({ products }: { products: Product[] }) {
  return (
    <ProductRail
      eyebrow="Just Arrived"
      title="New this season"
      lede="The latest to drop — printed in small runs, listed the moment they land, and never in big numbers."
      products={products}
      ctaHref="/shop?tag=New"
      ctaLabel="See All New Arrivals"
    />
  );
}
