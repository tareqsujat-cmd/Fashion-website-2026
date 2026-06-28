import Section from "@/components/ui/Section";
import SectionHeader from "@/components/ui/SectionHeader";
import ProductCard from "@/components/ui/ProductCard";
import { getByTag } from "@/lib/products";

export default function BestSellers() {
  const products = getByTag("Bestseller", 4);

  return (
    <Section id="bestsellers" className="cv-auto">
      <SectionHeader
        align="center"
        eyebrow="Loved by Thousands"
        title="The Bestsellers"
        description="The pieces our clients return to, season after season. Timeless by demand."
      />
      <div className="mt-14 grid grid-cols-2 gap-x-6 gap-y-12 lg:grid-cols-4">
        {products.map((p, i) => (
          <ProductCard key={p.id} product={p} index={i} />
        ))}
      </div>
    </Section>
  );
}
