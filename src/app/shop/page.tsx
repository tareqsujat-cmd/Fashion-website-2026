import type { Metadata } from "next";
import { Suspense } from "react";
import ShopClient from "@/components/shop/ShopClient";

export const metadata: Metadata = {
  title: "Shop the Collection",
  description:
    "Explore the full Tareq and Co collection — outerwear, tailoring, knitwear, footwear and accessories. Filter by category, size, colour and price.",
};

export default function ShopPage() {
  return (
    <Suspense fallback={<div className="container-luxe py-32" />}>
      <ShopClient />
    </Suspense>
  );
}
