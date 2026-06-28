"use client";

import { SITE } from "@/lib/constants";
import { cn } from "@/lib/utils";

/**
 * Original luxury monogram — an engraved ring enclosing the house initials,
 * rendered as crisp SVG so it stays razor-sharp at any size. No external asset.
 */
export default function BrandLogo({
  size = "md",
  withName = true,
  className,
}: {
  size?: "sm" | "md" | "lg";
  withName?: boolean;
  className?: string;
}) {
  const dim = size === "lg" ? 92 : size === "md" ? 72 : 52;

  return (
    <div className={cn("flex flex-col items-center gap-5", className)}>
      <svg
        width={dim}
        height={dim}
        viewBox="0 0 100 100"
        fill="none"
        role="img"
        aria-label={`${SITE.name} monogram`}
        className="text-white"
      >
        <circle cx="50" cy="50" r="47" stroke="currentColor" strokeWidth="0.75" opacity="0.5" />
        <circle cx="50" cy="50" r="40" stroke="currentColor" strokeWidth="0.5" opacity="0.3" />
        {/* Serif initials "T C" with an ampersand flourish */}
        <text
          x="50"
          y="58"
          textAnchor="middle"
          className="font-display"
          fontSize="30"
          letterSpacing="1"
          fill="currentColor"
        >
          T&amp;C
        </text>
      </svg>

      {withName && (
        <div className="flex flex-col items-center gap-1.5">
          <span className="font-display text-2xl tracking-[0.25em] text-white md:text-3xl">
            {SITE.name.toUpperCase()}
          </span>
          <span className="font-sans-luxe text-[9px] uppercase tracking-[0.45em] text-white/60">
            Dhaka · Est. 1962
          </span>
        </div>
      )}
    </div>
  );
}
