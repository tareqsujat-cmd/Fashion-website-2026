import Hero from "@/components/sections/Hero";
import Brands from "@/components/sections/Brands";
import FeaturedCollection from "@/components/sections/FeaturedCollection";
import ProductRail from "@/components/sections/ProductRail";
import Categories from "@/components/sections/Categories";
import EditorialBanner from "@/components/sections/EditorialBanner";
import LookbookTeaser from "@/components/sections/LookbookTeaser";
import BestSellers from "@/components/sections/BestSellers";
import Stats from "@/components/sections/Stats";
import Reviews from "@/components/sections/Reviews";
import InstagramGallery from "@/components/sections/InstagramGallery";
import NewsletterCTA from "@/components/sections/NewsletterCTA";
import RecentlyViewed from "@/components/sections/RecentlyViewed";
import { getByTag } from "@/lib/products";

export default function Home() {
  const newArrivals = getByTag("New");
  const trending = getByTag("Trending");

  return (
    <>
      <Hero />
      <Brands />
      <FeaturedCollection />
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
      <BestSellers />
      <LookbookTeaser />
      <Stats />
      <Reviews />
      <RecentlyViewed />
      <InstagramGallery />
      <NewsletterCTA />
    </>
  );
}
