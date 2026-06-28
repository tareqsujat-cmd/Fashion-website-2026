"use client";

import Section from "@/components/ui/Section";
import SectionHeader from "@/components/ui/SectionHeader";
import ProductCarousel from "@/components/ui/ProductCarousel";
import { PRODUCTS } from "@/lib/products";
import { useRecentlyViewed } from "@/store/useStore";
import { useMounted } from "@/hooks/useMounted";

/** Personalised rail driven by the persisted recently-viewed store. */
export default function RecentlyViewed() {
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
