import type { Product } from "@/lib/types";
import SectionHeading from "@/components/ui/SectionHeading";
import Reveal from "@/components/ui/Reveal";
import Button from "@/components/ui/Button";
import ProductCard from "@/components/product/ProductCard";
import SceneMarker from "@/components/atmosphere/SceneMarker";

/**
 * Shop the House: a wide product grid — the homepage's biggest block of pure
 * merchandise. Where the rails above show a curated handful, this is the floor
 * of the boutique: a dozen pieces across the rails, every one a click from its
 * own page and its bag. It is what makes the homepage product-first without
 * surrendering the room's calm — the same editorial card, just many of them.
 *
 * Renders nothing when there is nothing left to show.
 */
export default function Collection({ products }: { products: Product[] }) {
  if (products.length === 0) return null;

  return (
    <section className="cv-auto container-luxe relative py-28 md:py-40">
      <SceneMarker scene="boutique" />
      <SectionHeading
        eyebrow="The Collection"
        title="Shop the house"
        lede="A wider look across the rails — hoodies, tees, shirts and more. Every piece is a click from its page, and from your bag."
      />

      <div className="mt-16 grid grid-cols-2 gap-x-6 gap-y-12 md:mt-24 md:gap-x-8 md:gap-y-16 lg:grid-cols-4">
        {products.map((p, i) => (
          <Reveal key={p.id} delay={(i % 4) * 0.06}>
            <ProductCard product={p} />
          </Reveal>
        ))}
      </div>

      <Reveal className="mt-16 text-center md:mt-20">
        <Button href="/shop" variant="outline">
          Shop Everything
        </Button>
      </Reveal>
    </section>
  );
}
