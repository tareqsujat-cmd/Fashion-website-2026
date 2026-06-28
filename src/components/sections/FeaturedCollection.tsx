import Image from "next/image";
import Link from "next/link";
import Section from "@/components/ui/Section";
import SectionHeader from "@/components/ui/SectionHeader";
import Reveal from "@/components/ui/Reveal";
import ProductCard from "@/components/ui/ProductCard";
import { getFeatured } from "@/lib/products";
import { img } from "@/lib/utils";

/** Editorial split: a large campaign visual beside the featured product grid. */
export default function FeaturedCollection() {
  const featured = getFeatured(4);

  return (
    <Section id="featured">
      <SectionHeader
        eyebrow="The Edit"
        title="Featured Collection"
        description="A curated selection of the season's most coveted pieces — defined by restraint, elevated by craft."
        cta={{ label: "Shop all", href: "/shop?tag=Bestseller" }}
      />

      <div className="mt-14 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Editorial visual */}
        <Reveal className="lg:col-span-5" direction="left">
          <Link
            href="/shop?collection=noir-edit"
            data-cursor="Explore"
            className="group relative block h-full min-h-[420px] overflow-hidden rounded-3xl"
          >
            <Image
              src={img("featured-editorial", 800, 1100)}
              alt="The Noir Edit campaign"
              fill
              sizes="(max-width:1024px) 100vw, 40vw"
              className="object-cover transition-transform duration-[1.2s] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-110"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-noir via-noir/30 to-transparent" />
            <div className="absolute bottom-8 left-8 right-8">
              <span className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
                Collection 01
              </span>
              <h3 className="mt-2 font-display text-4xl text-cream">
                The Noir Edit
              </h3>
              <p className="mt-2 max-w-xs text-sm text-fog">
                A monochrome study in tailoring and texture.
              </p>
              <span className="mt-4 inline-flex items-center gap-2 font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-cream">
                Discover
                <span className="h-px w-8 bg-gold transition-all duration-500 group-hover:w-12" />
              </span>
            </div>
          </Link>
        </Reveal>

        {/* Product grid */}
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 lg:col-span-7">
          {featured.map((p, i) => (
            <ProductCard key={p.id} product={p} index={i} />
          ))}
        </div>
      </div>
    </Section>
  );
}
