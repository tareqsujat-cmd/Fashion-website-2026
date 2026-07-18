"use client";

import { PiHeartLight, PiHeartFill } from "react-icons/pi";
import { useWishlist } from "@/store/useStore";
import { useMounted } from "@/hooks/useMounted";
import { cn } from "@/lib/utils";

/**
 * The quiet heart. A glass chip that remembers a piece across visits
 * (persisted wishlist store). Rendered un-filled until mounted so the
 * server markup and first client paint agree. Clicks never navigate —
 * the surrounding card link is preventDefault'ed.
 */
export default function WishlistHeart({
  productId,
  className,
  size = "md",
}: {
  productId: string;
  className?: string;
  size?: "md" | "lg";
}) {
  const mounted = useMounted();
  const has = useWishlist((s) => s.ids.includes(productId));
  const toggle = useWishlist((s) => s.toggle);
  const saved = mounted && has;

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? "Remove from saved pieces" : "Save this piece"}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(productId);
      }}
      className={cn(
        "glass flex items-center justify-center rounded-full transition-all duration-300",
        size === "lg" ? "h-12 w-12" : "h-10 w-10",
        saved ? "text-gold-soft" : "text-fog hover:text-cream",
        className,
      )}
    >
      {saved ? (
        <PiHeartFill aria-hidden className={size === "lg" ? "h-5.5 w-5.5" : "h-4.5 w-4.5"} />
      ) : (
        <PiHeartLight aria-hidden className={size === "lg" ? "h-5.5 w-5.5" : "h-4.5 w-4.5"} />
      )}
    </button>
  );
}
