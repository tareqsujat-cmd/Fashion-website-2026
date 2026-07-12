"use client";

import { FiHeart } from "react-icons/fi";
import { useWishlist } from "@/store/useStore";
import type { Product } from "@/lib/types";
import { useMounted } from "@/hooks/useMounted";
import ProductCard from "@/components/ui/ProductCard";
import TextReveal from "@/components/ui/TextReveal";
import Button from "@/components/ui/Button";

/** Catalogue passed from the wishlist page (a Server Component). */
export default function WishlistView({ catalogue }: { catalogue: Product[] }) {
  const PRODUCTS = catalogue;
  const mounted = useMounted();
  const ids = useWishlist((s) => s.ids);
  const clear = useWishlist((s) => s.clear);

  const products = ids
    .map((id) => PRODUCTS.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  return (
    <div className="container-luxe py-16 md:py-24">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <span className="flex items-center gap-3 font-sans-luxe text-[11px] uppercase tracking-luxe text-gold">
            <span className="h-px w-8 bg-gold/60" /> Saved Pieces
          </span>
          <TextReveal
            as="h1"
            text="Your Wishlist"
            className="mt-4 font-display text-5xl text-cream md:text-7xl"
          />
        </div>
        {mounted && products.length > 0 && (
          <button
            onClick={clear}
            className="font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-mist underline-offset-4 hover:text-cream hover:underline"
          >
            Clear all
          </button>
        )}
      </div>

      {!mounted ? null : products.length === 0 ? (
        <div className="flex flex-col items-center gap-6 py-24 text-center">
          <FiHeart size={48} className="text-ash" />
          <p className="font-display text-2xl text-cream">
            Your wishlist is empty
          </p>
          <p className="max-w-md text-mist">
            Tap the heart on any piece to save it here for later.
          </p>
          <Button href="/shop" variant="solid" size="lg">
            Discover pieces
          </Button>
        </div>
      ) : (
        <div className="mt-14 grid grid-cols-2 gap-x-5 gap-y-12 md:grid-cols-3 lg:grid-cols-4">
          {products.map((p, i) => (
            <ProductCard key={p.id} product={p} index={i} />
          ))}
        </div>
      )}
    </div>
  );
}
