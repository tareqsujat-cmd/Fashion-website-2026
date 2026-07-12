import type { Product } from "@/lib/types";
import Section from "@/components/ui/Section";
import SectionHeader from "@/components/ui/SectionHeader";
import ProductCard from "@/components/ui/ProductCard";

/**
 * Data arrives as a prop from the homepage.
 *
 * This component could technically query the database itself (it is a Server
 * Component), but the lint guard bans src/components/** from importing
 * src/server/** — and rightly so: it cannot tell a server component from a
 * client one by path alone, and the cost of that rule being wrong once is a
 * database credential in the browser bundle. Fetching in the page and passing
 * down is both safer and the clearer data flow.
 */
export default function BestSellers({ products }: { products: Product[] }) {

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
