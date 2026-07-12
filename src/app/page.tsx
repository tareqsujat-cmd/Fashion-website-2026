import Hero from "@/components/sections/Hero";
import Brands from "@/components/sections/Brands";
import FeaturedCollection from "@/components/sections/FeaturedCollection";
import ProductRail from "@/components/sections/ProductRail";
import Categories from "@/components/sections/Categories";
import EditorialBanner from "@/components/sections/EditorialBanner";
import BrandStory from "@/components/sections/BrandStory";
import LookbookTeaser from "@/components/sections/LookbookTeaser";
import BestSellers from "@/components/sections/BestSellers";
import Stats from "@/components/sections/Stats";
import Reviews from "@/components/sections/Reviews";
import InstagramGallery from "@/components/sections/InstagramGallery";
import NewsletterCTA from "@/components/sections/NewsletterCTA";
import RecentlyViewed from "@/components/sections/RecentlyViewed";
import LiquidCouture from "@/components/backgrounds/LiquidCouture";
import {
  getAllProducts,
  getByTag,
  getFeatured,
} from "@/server/dal/catalog-public";

/** Hourly ISR: an admin price change reaches the homepage without a redeploy. */
export const revalidate = 3600;

export default async function Home() {
  const [newArrivals, trending, bestSellers, featured, allProducts] =
    await Promise.all([
      getByTag("New"),
      getByTag("Trending"),
      getByTag("Bestseller", 4),
      getFeatured(4),
      getAllProducts(),
    ]);

  return (
    <>
      {/* Homepage-only signature background — original liquid-glass WebGL field
          (covers the global CSS backdrop here). */}
      <LiquidCouture />
      <Hero />
      <Brands />
      <FeaturedCollection featured={featured} />
      <ProductRail
        id="new-arrivals"
        eyebrow="Just Landed"
        title="New Arrivals"
        description="The latest additions to the house — fresh from the atelier."
        products={newArrivals}
        cta={{ label: "Shop new in", href: "/shop?tag=New" }}
      />
      <Categories />
      <ProductRail
        id="trending"
        eyebrow="In Demand"
        title="Trending Now"
        description="The pieces capturing attention this season."
        products={trending}
        cta={{ label: "Shop trending", href: "/shop?tag=Trending" }}
      />
      <EditorialBanner />
      <BrandStory />
      <BestSellers products={bestSellers} />
      <LookbookTeaser />
      <Stats />
      <Reviews />
      <RecentlyViewed catalogue={allProducts} />
      <InstagramGallery />
      <NewsletterCTA />
    </>
  );
}
