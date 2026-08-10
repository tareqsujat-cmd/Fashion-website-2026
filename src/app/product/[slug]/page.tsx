import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getAllProductSlugs,
  getProductBySlug,
  getRelated,
} from "@/server/dal/catalog-public";
import { SITE } from "@/lib/constants";
import { REVIEWS } from "@/lib/products";
import ProductGallery from "@/components/product/ProductGallery";
import PurchasePanel from "@/components/product/PurchasePanel";
import ProductCard from "@/components/product/ProductCard";
import RecentlyViewed from "@/components/product/RecentlyViewed";
import Reveal from "@/components/ui/Reveal";
import SectionHeading from "@/components/ui/SectionHeading";

/**
 * The product page: the gallery hangs left and stays generous; the purchase
 * panel rides sticky on the right like a sales associate who knows when to
 * stand quietly. Below, the house suggests what else belongs in the bag.
 */

export async function generateStaticParams() {
  try {
    const slugs = await getAllProductSlugs();
    return slugs.map((slug) => ({ slug }));
  } catch {
    return [];
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug).catch(() => null);
  if (!product) return { title: "Not Found" };
  return {
    title: product.name,
    description: product.description,
    openGraph: {
      title: `${product.name} · ${SITE.name}`,
      description: product.description,
      images: product.images[0] ? [{ url: product.images[0] }] : undefined,
    },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProductBySlug(slug).catch(() => null);
  if (!product) notFound();

  const related = await getRelated(product, 4).catch(() => []);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    image: product.images,
    brand: { "@type": "Brand", name: product.brand },
    offers: {
      "@type": "Offer",
      priceCurrency: "BDT",
      price: product.price,
      availability: product.inStock
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      url: `${SITE.url}/product/${product.slug}`,
    },
    aggregateRating:
      product.reviewCount > 0
        ? {
            "@type": "AggregateRating",
            ratingValue: product.rating,
            reviewCount: product.reviewCount,
          }
        : undefined,
  };

  return (
    <div className="pt-24 md:pt-28">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="container-luxe grid gap-14 py-14 lg:grid-cols-[1.15fr_1fr] lg:gap-20 lg:py-20">
        <ProductGallery images={product.images} name={product.name} />
        <div className="lg:sticky lg:top-32 lg:self-start">
          {/* r3/r5 are the two house-level voices that name no specific
              garment — the honest pair to show beside any product. */}
          <PurchasePanel
            product={product}
            reviews={REVIEWS.filter((r) => r.id === "r3" || r.id === "r5")}
          />
        </div>
      </div>

      {related.length > 0 && (
        <section className="cv-auto container-luxe pb-24 pt-10 md:pb-32">
          <SectionHeading
            align="left"
            eyebrow="Complete the Wardrobe"
            title="The house also suggests"
          />
          <div className="mt-14 grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((p, i) => (
              <Reveal key={p.id} delay={i * 0.07}>
                <ProductCard product={p} />
              </Reveal>
            ))}
          </div>
        </section>
      )}

      <RecentlyViewed
        current={{
          id: product.id,
          slug: product.slug,
          name: product.name,
          category: product.category,
          image: product.images[0] ?? "",
          price: product.price,
        }}
      />
    </div>
  );
}
