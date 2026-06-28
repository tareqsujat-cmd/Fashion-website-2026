import type { Metadata } from "next";
import WishlistView from "@/components/wishlist/WishlistView";

export const metadata: Metadata = {
  title: "Wishlist",
  description: "Your curated edit of saved Tareq and Co pieces.",
};

export default function WishlistPage() {
  return <WishlistView />;
}
