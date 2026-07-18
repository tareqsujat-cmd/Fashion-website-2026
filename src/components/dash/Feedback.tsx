import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Empty, loading and error states.
 *
 * An empty state is not a failure to show data — it is the first thing a new
 * merchant sees, and often the most-viewed screen in a young shop. It gets the
 * same care as a full one: say what belongs here, and offer the one action that
 * fills it.
 */

export function EmptyState({
  title,
  body,
  action,
  icon,
}: {
  title: string;
  body?: string;
  action?: { label: string; href: string };
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      {icon && (
        <span className="mb-5 grid h-12 w-12 place-items-center rounded-full border border-white/10 bg-white/[0.03] text-ash">
          {icon}
        </span>
      )}
      <p className="font-display text-xl text-cream">{title}</p>
      {body && (
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-mist">{body}</p>
      )}
      {action && (
        <Link
          href={action.href}
          className="mt-6 rounded-full bg-cream px-6 py-2.5 font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-noir transition-colors hover:bg-gold"
        >
          {action.label}
        </Link>
      )}
    </div>
  );
}

/**
 * Skeleton.
 *
 * Animated with `opacity` only. The obvious implementation animates
 * `background-position` on a gradient, which repaints the element every frame —
 * with twenty skeletons on screen that is twenty repaints per frame, and the
 * loading state janks harder than the content it stands in for.
 */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "animate-pulse rounded-lg bg-white/[0.06]",
        className,
      )}
    />
  );
}

export function StatSkeleton() {
  return (
    <div className="dash-surface rounded-2xl p-5 md:p-6">
      <Skeleton className="h-2.5 w-20" />
      <Skeleton className="mt-4 h-8 w-28" />
      <Skeleton className="mt-3 h-2.5 w-16" />
    </div>
  );
}

/** A polite, non-alarming inline error. Never a red wall. */
export function InlineError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-[11px] leading-relaxed text-bordeaux-soft">
      {children}
    </p>
  );
}
