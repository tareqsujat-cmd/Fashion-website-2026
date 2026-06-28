import Link from "next/link";
import { cn } from "@/lib/utils";
import TextReveal from "./TextReveal";
import Reveal from "./Reveal";
import { HiArrowLongRight } from "react-icons/hi2";

interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: "left" | "center";
  cta?: { label: string; href: string };
  className?: string;
  titleClassName?: string;
}

/** Reusable editorial section header with eyebrow, masked title and CTA. */
export default function SectionHeader({
  eyebrow,
  title,
  description,
  align = "left",
  cta,
  className,
  titleClassName,
}: SectionHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-6",
        align === "center" && "items-center text-center",
        align === "left" && cta && "md:flex-row md:items-end md:justify-between",
        className,
      )}
    >
      <div
        className={cn(
          "flex flex-col gap-4",
          align === "center" && "items-center",
        )}
      >
        {eyebrow && (
          <Reveal direction="none">
            <span className="flex items-center gap-3 font-sans-luxe text-[11px] uppercase tracking-luxe text-gold">
              <span className="h-px w-8 bg-gold/60" />
              {eyebrow}
            </span>
          </Reveal>
        )}
        <TextReveal
          as="h2"
          text={title}
          className={cn(
            "max-w-4xl font-display text-4xl leading-[1.05] text-cream md:text-6xl",
            align === "center" && "justify-center",
            titleClassName,
          )}
        />
        {description && (
          <Reveal delay={0.1}>
            <p
              className={cn(
                "max-w-xl text-pretty font-body text-sm leading-relaxed text-mist md:text-base",
                align === "center" && "mx-auto",
              )}
            >
              {description}
            </p>
          </Reveal>
        )}
      </div>

      {cta && (
        <Reveal direction="none" delay={0.15}>
          <Link
            href={cta.href}
            data-cursor="View"
            className="group inline-flex items-center gap-3 font-sans-luxe text-xs uppercase tracking-wide-luxe text-cream"
          >
            <span className="relative">
              {cta.label}
              <span className="absolute -bottom-1 left-0 h-px w-full origin-right scale-x-0 bg-gold transition-transform duration-500 group-hover:origin-left group-hover:scale-x-100" />
            </span>
            <HiArrowLongRight className="text-gold transition-transform duration-500 group-hover:translate-x-1" />
          </Link>
        </Reveal>
      )}
    </div>
  );
}
