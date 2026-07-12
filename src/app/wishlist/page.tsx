import type { Metadata } from "next";
import WishlistView from "@/components/wishlist/WishlistView";
import { getAllProducts } from "@/server/dal/catalog-public";

export const metadata: Metadata = {
  title: "Wishlist",
  description: "Your curated edit of saved Tareq and Co pieces.",
};

/** Server Component: reads the catalogue, passes it to the client view, which
 *  resolves the ids persisted in localStorage. */
export const revalidate = 3600;

export default async function WishlistPage() {
  const products = await getAllProducts();
  return <WishlistView catalogue={products} />;
}
