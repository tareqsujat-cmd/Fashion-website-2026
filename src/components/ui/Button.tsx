"use client";

import Link from "next/link";
import { forwardRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import Magnetic from "./Magnetic";

type Variant = "solid" | "outline" | "ghost" | "gold";
type Size = "sm" | "md" | "lg";

interface BaseProps {
  children: ReactNode;
  variant?: Variant;
  size?: Size;
  className?: string;
  magnetic?: boolean;
  full?: boolean;
}

const sizes: Record<Size, string> = {
  sm: "h-10 px-5 text-[11px]",
  md: "h-12 px-8 text-xs",
  lg: "h-14 px-10 text-[13px]",
};

const variants: Record<Variant, string> = {
  solid: "bg-cream text-noir hover:text-cream",
  gold: "bg-gold text-noir hover:text-cream",
  outline: "border border-white/25 text-cream hover:text-noir",
  ghost: "text-cream hover:text-gold",
};

const fillColor: Record<Variant, string> = {
  solid: "bg-noir",
  gold: "bg-noir",
  outline: "bg-cream",
  ghost: "bg-transparent",
};

function Inner({
  children,
  variant = "solid",
  size = "md",
  className,
  full,
}: BaseProps) {
  return (
    <span
      className={cn(
        "group/btn relative inline-flex select-none items-center justify-center overflow-hidden rounded-full font-sans-luxe uppercase tracking-wide-luxe transition-colors duration-500",
        sizes[size],
        variants[variant],
        full && "w-full",
        className,
      )}
    >
      {/* sweeping fill */}
      {variant !== "ghost" && (
        <span
          className={cn(
            "absolute inset-0 -z-0 origin-bottom scale-y-0 rounded-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/btn:scale-y-100",
            fillColor[variant],
          )}
        />
      )}
      <span className="relative z-10 flex items-center gap-2">{children}</span>
    </span>
  );
}

interface ButtonProps
  extends BaseProps,
    Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, keyof BaseProps> {
  href?: string;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { href, magnetic = true, ...props },
  ref,
) {
  const content = <Inner {...props} />;
  const wrapped = magnetic ? (
    <Magnetic strength={0.25}>{content}</Magnetic>
  ) : (
    content
  );

  if (href) {
    const isExternal = href.startsWith("http");
    if (isExternal) {
      return (
        <a href={href} target="_blank" rel="noopener noreferrer" data-cursor="">
          {wrapped}
        </a>
      );
    }
    return (
      <Link href={href} data-cursor="">
        {wrapped}
      </Link>
    );
  }

  // Strip presentational-only props before spreading onto the DOM button.
  const {
    variant: _v,
    size: _s,
    className: _c,
    full: _f,
    children: _ch,
    ...rest
  } = props;

  return (
    <button ref={ref} data-cursor="" {...rest}>
      {wrapped}
    </button>
  );
});

export default Button;
