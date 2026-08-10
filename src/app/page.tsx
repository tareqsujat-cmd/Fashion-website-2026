import type { Category, Product } from "@/lib/types";
import { SITE } from "@/lib/constants";
import { getAllProducts } from "@/server/dal/catalog-public";
import Hero from "@/components/home/Hero";
import TrustRibbon from "@/components/home/TrustRibbon";
import Categories, { type CategoryTile } from "@/components/home/Categories";
import NewArrivals from "@/components/home/NewArrivals";
import BestSellers from "@/components/home/BestSellers";
import Collection from "@/components/home/Collection";
import Edits from "@/components/home/Edits";
import Showcase from "@/components/home/Showcase";
import Story from "@/components/home/Story";
import Testimonials from "@/components/home/Testimonials";
import Gallery from "@/components/home/Gallery";
import Invitation from "@/components/home/Invitation";

/**
 * The homepage: the rooms, walked in order.
 *
 *   Hero → the house's terms (a thin band) → the Departments (shop by
 *   category) → New Arrivals → the Edits → the season's Selection →
 *   the House Favourites → Shop the House (the wide grid) → the House →
 *   voices → the Gallery → an invitation → (footer).
 *
 * The rooms after the hero exist to answer, in order, the only two
 * questions a first-time visitor actually has: "can I trust this?" and
 * "what does this house sell?" — terms, then real categories, then real
 * pieces with real prices, all before any storytelling.
 *
 * Product data comes from Postgres at build time. If the database is
 * unreachable the page still ships — the product rooms simply render
 * nothing, because a broken shop window is worse than a smaller one.
 */

/** The order departments hang in — heaviest garments first, accessories last.
 *  Only categories that actually hold stock are shown. */
const CATEGORY_ORDER: Category[] = [
  "Hoodies",
  "Sweatshirts",
  "T-Shirts",
  "Shirts",
  "Outerwear",
  "Tailoring",
  "Knitwear",
  "Dresses",
  "Denim",
  "Footwear",
  "Bags",
  "Accessories",
];

/** One tile per stocked category, each wearing a representative garment's
 *  own photograph (a featured piece if there is one). */
function toCategoryTiles(products: Product[]): CategoryTile[] {
  const byCategory = new Map<Category, Product[]>();
  for (const p of products) {
    const list = byCategory.get(p.category) ?? [];
    list.push(p);
    byCategory.set(p.category, list);
  }

  return CATEGORY_ORDER.filter((c) => byCategory.has(c)).flatMap((c) => {
    const items = byCategory.get(c)!;
    const face =
      items.find((p) => p.featured && p.images[0]) ??
      items.find((p) => p.images[0]);
    if (!face) return [];
    return [
      {
        name: c,
        href: `/shop?category=${encodeURIComponent(c)}`,
        image: face.images[0]!,
        count: items.length,
      },
    ];
  });
}

/** The freshest pieces. Prefer the "New"-tagged; only if there are too few
 *  to fill a rail do we pad with the rest, so the room is never sparse.
 *  Anything already hung in the Selection is excluded, so a featured-and-new
 *  piece is spotlighted there rather than doubled here. */
function toNewArrivals(products: Product[], shownAbove: Product[]): Product[] {
  const above = new Set(shownAbove.map((p) => p.id));
  // Newest first, so the pieces most recently added to the catalogue lead the
  // rail rather than whatever sorts first alphabetically.
  const byNewest = (a: Product, b: Product) => (b.createdAt ?? 0) - (a.createdAt ?? 0);
  const tagged = products
    .filter((p) => p.tags.includes("New") && !above.has(p.id))
    .sort(byNewest);
  const source =
    tagged.length >= 4
      ? tagged
      : [
          ...tagged,
          ...products
            .filter((p) => !tagged.includes(p) && !above.has(p.id))
            .sort(byNewest),
        ];
  return source.slice(0, 8);
}

/** The genuinely best-selling pieces, never padded. A piece can be both new
 *  and a favourite, so anything already hanging in the rooms above is
 *  dropped — the homepage should not show the same coat twice — unless that
 *  would leave too few to make a rail, in which case a short honest row
 *  beats a contrived one. */
function toBestSellers(products: Product[], shownAbove: Product[]): Product[] {
  const tagged = products.filter((p) => p.tags.includes("Bestseller"));
  const above = new Set(shownAbove.map((p) => p.id));
  const fresh = tagged.filter((p) => !above.has(p.id));
  return (fresh.length >= 4 ? fresh : tagged).slice(0, 8);
}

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
  const categoryTiles = toCategoryTiles(products);
  const newArrivals = toNewArrivals(products, selection);
  const bestSellers = toBestSellers(products, [...selection, ...newArrivals]);

  // The wide grid: everything not already hung in a rail above, up to sixteen —
  // fresh merchandise, so the homepage keeps giving rather than repeating.
  const shownAbove = new Set(
    [...selection, ...newArrivals, ...bestSellers].map((p) => p.id),
  );
  const collection = products.filter((p) => !shownAbove.has(p.id)).slice(0, 16);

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
        <TrustRibbon />
        <Categories tiles={categoryTiles} />
        <NewArrivals products={newArrivals} />
        <Edits />
        <Showcase products={selection} />
        <BestSellers products={bestSellers} />
        <Collection products={collection} />
        <Story />
        <Testimonials />
        <Gallery />
        <Invitation />
      </Hero>
    </>
  );
}
