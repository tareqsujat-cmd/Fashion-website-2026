import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Dashboard primitives.
 *
 * Every one of these is a SERVER component — no "use client", no hooks, no
 * event handlers. They therefore ship exactly zero bytes of JavaScript to the
 * browser. A dashboard is mostly static composition; paying for hydration to
 * render a card that never changes is the cheapest performance mistake to make
 * and the easiest to avoid. Interactivity lives in small, explicit client
 * islands (see OrderActions), not in the layout.
 */

/* ── Card ───────────────────────────────────────────────────────────────────*/

export function Card({
  children,
  className,
  interactive = false,
  as: Tag = "section",
}: {
  children: ReactNode;
  className?: string;
  /** Adds the GPU-only hover lift. Only for cards that are actually clickable. */
  interactive?: boolean;
  as?: "section" | "div" | "article" | "li";
}) {
  return (
    <Tag
      className={cn(
        "dash-surface rounded-2xl p-6 md:p-7",
        interactive && "dash-lift",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

/* ── Section heading, used inside cards ─────────────────────────────────────*/

export function CardTitle({
  children,
  action,
}: {
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <h2 className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
        {children}
      </h2>
      {action}
    </div>
  );
}

/* ── Page header ────────────────────────────────────────────────────────────*/

export function PageHeader({
  title,
  subtitle,
  meta,
  actions,
}: {
  title: string;
  subtitle?: string;
  /** Badges or small facts that sit beside the title. */
  meta?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-3xl text-cream md:text-4xl">{title}</h1>
          {meta}
        </div>
        {subtitle && (
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-mist">
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-3">{actions}</div>}
    </header>
  );
}
