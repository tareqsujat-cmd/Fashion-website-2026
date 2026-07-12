"use client";

import Section from "@/components/ui/Section";
import SectionHeader from "@/components/ui/SectionHeader";
import ProductCarousel from "@/components/ui/ProductCarousel";
import { useRecentlyViewed } from "@/store/useStore";
import type { Product } from "@/lib/types";
import { useMounted } from "@/hooks/useMounted";

/**
 * The catalogue arrives as a prop from the homepage (a Server Component), since
 * a client component cannot query Postgres. Ids come from localStorage, so an
 * id that no longer exists simply drops out of the list rather than crashing.
 */
export default function RecentlyViewed({ catalogue }: { catalogue: Product[] }) {
  const PRODUCTS = catalogue;
  const mounted = useMounted();
  const ids = useRecentlyViewed((s) => s.ids);

  if (!mounted || ids.length === 0) return null;

  const products = ids
    .map((id) => PRODUCTS.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  if (products.length === 0) return null;

  return (
    <Section id="recently-viewed">
      <SectionHeader eyebrow="Pick Up Where You Left" title="Recently Viewed" />
      <div className="mt-14">
        <ProductCarousel products={products} />
      </div>
    </Section>
  );
}
