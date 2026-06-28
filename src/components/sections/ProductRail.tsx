import Section from "@/components/ui/Section";
import SectionHeader from "@/components/ui/SectionHeader";
import ProductCarousel from "@/components/ui/ProductCarousel";
import type { Product } from "@/lib/types";

interface ProductRailProps {
  id?: string;
  eyebrow: string;
  title: string;
  description?: string;
  products: Product[];
  cta?: { label: string; href: string };
  className?: string;
}

/** Section header + horizontal product carousel — reused across the homepage. */
export default function ProductRail({
  id,
  eyebrow,
  title,
  description,
  products,
  cta,
  className,
}: ProductRailProps) {
  return (
    <Section id={id} className={className}>
      <SectionHeader
        eyebrow={eyebrow}
        title={title}
        description={description}
        cta={cta}
      />
      <div className="mt-14">
        <ProductCarousel products={products} />
      </div>
    </Section>
  );
}
