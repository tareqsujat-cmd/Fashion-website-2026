import { cn } from "@/lib/utils";
import type { ProductTag } from "@/lib/types";

const styles: Record<ProductTag, string> = {
  New: "bg-cream text-noir",
  Bestseller: "bg-gold text-noir",
  Trending: "border border-cream/40 text-cream",
  Limited: "bg-bordeaux/90 text-cream",
  Sale: "bg-noir text-gold border border-gold/40",
};

export default function Badge({
  tag,
  className,
}: {
  tag: ProductTag;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-3 py-1 font-sans-luxe text-[9px] font-medium uppercase tracking-wide-luxe",
        styles[tag],
        className,
      )}
    >
      {tag}
    </span>
  );
}
