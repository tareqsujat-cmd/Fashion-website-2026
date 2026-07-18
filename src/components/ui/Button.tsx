import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The house button.
 *
 * Three materials, all deliberately quiet:
 *   gold    — brushed-gold fill, espresso type. The single loudest thing the
 *             system permits; one per view, ideally.
 *   outline — hairline over dark surfaces, filling softly on hover.
 *   ghost   — an uppercase label with a hairline that draws itself; for
 *             editorial "View the collection →" moments.
 *
 * `tone="light"` re-cuts outline/ghost for the linen gallery sections.
 * Hover animates transform/opacity/color only — nothing that triggers layout.
 */

type Variant = "gold" | "outline" | "ghost";
type Tone = "dark" | "light";
type Size = "sm" | "md" | "lg";

interface BaseProps {
  variant?: Variant;
  tone?: Tone;
  size?: Size;
  className?: string;
  children: ReactNode;
}

type ButtonAsButton = BaseProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> & { href?: undefined };
type ButtonAsLink = BaseProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "className"> & { href: string };

export type ButtonProps = ButtonAsButton | ButtonAsLink;

const sizes: Record<Size, string> = {
  sm: "px-6 py-2.5 text-[10px]",
  md: "px-9 py-3.5 text-[11px]",
  lg: "px-12 py-4 text-[12px]",
};

function classes(variant: Variant, tone: Tone, size: Size, className?: string) {
  const base = cn(
    "group/btn relative inline-flex items-center justify-center gap-3 overflow-hidden",
    "font-sans-luxe uppercase tracking-[0.25em] whitespace-nowrap",
    "rounded-full transition-all duration-500 [transition-timing-function:var(--ease-luxe)]",
    // Tactility: a breath of pressure on press. Scale only — composited.
    "active:scale-[0.98]",
    "disabled:pointer-events-none disabled:opacity-40",
    sizes[size],
  );

  if (variant === "gold") {
    return cn(
      base,
      "bg-[linear-gradient(115deg,#E2C48E,#C9A265_55%,#A98443)] text-navy-deep",
      "shadow-gold hover:-translate-y-0.5 hover:brightness-105 active:translate-y-0",
      className,
    );
  }
  if (variant === "outline") {
    return cn(
      base,
      tone === "dark"
        ? "border border-cream/25 text-cream hover:border-gold/60 hover:bg-cream/5"
        : "border border-sepia/30 text-sepia hover:border-sepia/70 hover:bg-sepia/5",
      "hover:-translate-y-0.5 active:translate-y-0",
      className,
    );
  }
  // ghost
  return cn(
    "group/btn inline-flex items-center gap-3 font-sans-luxe uppercase tracking-[0.25em]",
    "text-[11px] transition-colors duration-500",
    tone === "dark" ? "text-mist hover:text-gold-soft" : "text-umber hover:text-sepia",
    className,
  );
}

function Arrow() {
  return (
    <span
      aria-hidden
      className="inline-block transition-transform duration-500 [transition-timing-function:var(--ease-luxe)] group-hover/btn:translate-x-1.5"
    >
      →
    </span>
  );
}

export default function Button(props: ButtonProps) {
  const {
    variant = "gold",
    tone = "dark",
    size = "md",
    className,
    children,
    ...rest
  } = props;

  const cls = classes(variant, tone, size, className);
  const content = (
    <>
      <span className="relative z-10 inline-flex items-center gap-3">
        {children}
        {variant === "ghost" && <Arrow />}
      </span>
      {variant === "gold" && (
        /* A slow light-sweep across the brushed gold on hover. */
        <span
          aria-hidden
          className="absolute inset-0 -translate-x-full bg-[linear-gradient(105deg,transparent_35%,rgba(251,246,235,0.35)_50%,transparent_65%)] transition-transform duration-1000 [transition-timing-function:var(--ease-luxe)] group-hover/btn:translate-x-full"
        />
      )}
    </>
  );

  if (typeof props.href === "string") {
    const { href, ...anchor } = rest as Omit<ButtonAsLink, keyof BaseProps>;
    return (
      <Link href={props.href} {...anchor} className={cls}>
        {content}
      </Link>
    );
  }

  const buttonRest = rest as Omit<ButtonAsButton, keyof BaseProps>;
  return (
    <button type={buttonRest.type ?? "button"} {...buttonRest} className={cls}>
      {content}
    </button>
  );
}
