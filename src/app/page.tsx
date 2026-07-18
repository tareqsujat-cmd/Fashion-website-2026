import type { Product } from "@/lib/types";
import { SITE } from "@/lib/constants";
import { getAllProducts } from "@/server/dal/catalog-public";
import Hero from "@/components/home/Hero";
import Edits from "@/components/home/Edits";
import Showcase from "@/components/home/Showcase";
import Story from "@/components/home/Story";
import Testimonials from "@/components/home/Testimonials";
import Gallery from "@/components/home/Gallery";
import Invitation from "@/components/home/Invitation";

/**
 * The homepage: seven rooms, walked in order.
 *
 *   Hero → the Edits → the season's Selection → the House (light room) →
 *   voices → the Gallery → an invitation → (footer).
 *
 * Product data comes from Postgres at build time. If the database is
 * unreachable the page still ships — the Selection simply does not hang,
 * because a broken shop window is worse than a smaller one.
 */
async function loadProducts(): Promise<Product[]> {
  try {
    return await getAllProducts();
  } catch {
    return [];
  }
}

export default async function Home() {
  const products = await loadProducts();
  const featured = products.filter((p) => p.featured);
  const selection = (featured.length >= 5 ? featured : products).slice(0, 5);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE.name,
    url: SITE.url,
    description: SITE.description,
    email: SITE.email,
    telephone: SITE.phone,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {/* The sections are children of Hero: its veil holds them stationary
          while the film dissolves, revealing the page that was always
          beneath. */}
      <Hero>
        <Edits />
        <Showcase products={selection} />
        <Story />
        <Testimonials />
        <Gallery />
        <Invitation />
      </Hero>
    </>
  );
}
