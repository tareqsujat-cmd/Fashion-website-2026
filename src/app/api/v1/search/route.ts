import { getAllProducts } from "@/server/dal/catalog-public";

/**
 * Public product search.
 *
 * SearchOverlay is mounted in the root layout — on *every* page, including the
 * admin. Passing it the catalogue as props would therefore ship the whole
 * catalogue with every single page, admin included, purely so a search box can
 * exist. A route handler keeps the payload where it belongs: fetched once, on
 * demand, when someone actually opens search.
 *
 * Versioned (/api/v1) from the outset. Cheap now; impossible to retrofit later.
 */
export const revalidate = 300; // cached; the catalogue is not volatile

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q")?.trim().toLowerCase() ?? "";

  const all = await getAllProducts();

  // No query: return a small, useful default rather than the whole catalogue.
  const matched = q
    ? all.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q)),
      )
    : all.filter((p) => p.tags.includes("Bestseller")).slice(0, 6);

  // Only what the overlay renders. Sending the full product objects would leak
  // description, care instructions and every image for no reason.
  const results = matched.slice(0, 12).map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    brand: p.brand,
    category: p.category,
    price: p.price,
    currency: p.currency,
    image: p.images[0] ?? "",
    inStock: p.inStock,
  }));

  return Response.json({ results, total: matched.length });
}
