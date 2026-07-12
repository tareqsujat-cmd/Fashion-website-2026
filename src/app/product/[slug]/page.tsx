import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getAllProductSlugs,
  getProductBySlug,
  getRelated,
} from "@/server/dal/catalog-public";
import { SITE } from "@/lib/constants";
import { formatPrice } from "@/lib/utils";
import ProductDetail from "@/components/product/ProductDetail";

/**
 * Slugs come from Postgres at build time, so a product added in the admin gets
 * its own prerendered page on the next build. This keeps every product page
 * STATIC (SSG) — the data source changed, the rendering mode did not.
 */
export async function generateStaticParams() {
  const slugs = await getAllProductSlugs();
  return slugs.map((slug) => ({ slug }));
}

/** Hourly ISR, so an admin price change reaches the shop without a redeploy. */
export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Product not found" };

  return {
    title: product.name,
    description: `${product.name} by ${product.brand} — ${product.description.slice(0, 140)}`,
    openGraph: {
      title: `${product.name} · ${SITE.name}`,
      description: product.description.slice(0, 160),
      images: [{ url: product.images[0] }],
      type: "website",
    },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const related = await getRelated(product, 4);

  // JSON-LD structured data
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    image: product.images,
    description: product.description,
    brand: { "@type": "Brand", name: product.brand },
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: product.rating,
      reviewCount: product.reviewCount,
    },
    offers: {
      "@type": "Offer",
      price: product.price,
      priceCurrency: product.currency,
      availability: product.inStock
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        // Escape `<` so no field can ever break out of the <script> tag (XSS hardening).
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <ProductDetail product={product} related={related} priceLabel={formatPrice(product.price, product.currency)} />
    </>
  );
}
