import type { MetadataRoute } from "next";
import { getAllProductSlugs } from "@/server/dal/catalog-public";
import { SITE } from "@/lib/constants";

/** Product URLs now come from the database, so a product added in the admin
 *  appears in the sitemap on the next build/revalidate. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  // Public, indexable routes only — /cart and /wishlist are disallowed in
  // robots.ts (session-specific, no SEO value) so they're omitted here.
  const routes = ["", "/shop", "/lookbook", "/about", "/contact", "/faq"].map(
    (path) => ({
      url: `${SITE.url}${path}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: path === "" ? 1 : 0.7,
    }),
  );

  // The static routes must ship even if the database is unreachable at build.
  const slugs = await getAllProductSlugs().catch(() => [] as string[]);
  const products = slugs.map((slug) => ({
    url: `${SITE.url}/product/${slug}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: 0.6,
  }));

  return [...routes, ...products];
}
