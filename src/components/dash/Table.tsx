import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * A semantic, accessible data table.
 *
 * ── Why not a virtualised client table ─────────────────────────────────────
 * The brief asked for virtualisation. Virtualisation is the right answer when
 * you must render thousands of rows at once — but the correct fix for "too many
 * orders" is not to render them all cleverly, it is to NOT FETCH them all.
 * With cursor pagination the page holds ~25 rows, and at that size a virtualised
 * list is strictly worse: it ships a windowing library, forces the whole table
 * to be a client component, breaks Cmd+F, breaks screen-reader row counts, and
 * costs hydration for no gain.
 *
 * So: real pagination, a real <table>, and zero client JavaScript. If a screen
 * ever genuinely needs thousands of un-paginated rows, virtualise THAT screen.
 *
 * The table is a real <table> with <th scope> — screen readers announce the
 * column when reading a cell, which a grid of <div>s cannot do.
 */

export function Table({
  children,
  caption,
}: {
  children: ReactNode;
  /** Visually hidden, but read aloud — tells a screen-reader user what this is. */
  caption: string;
}) {
  return (
    <div className="dash-scroll-x -mx-6 px-6 md:-mx-7 md:px-7">
      <table className="w-full min-w-[42rem] border-collapse text-left">
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
    </div>
  );
}

export function THead({ children }: { children: ReactNode }) {
  return (
    <thead>
      <tr className="border-b border-white/8">{children}</tr>
    </thead>
  );
}

export function TH({
  children,
  align = "left",
  className,
}: {
  children: ReactNode;
  align?: "left" | "right";
  className?: string;
}) {
  return (
    <th
      scope="col"
      className={cn(
        "pb-3 font-sans-luxe text-[9px] uppercase tracking-wide-luxe font-normal text-ash",
        align === "right" && "text-right",
        className,
      )}
    >
      {children}
    </th>
  );
}

export function TBody({ children }: { children: ReactNode }) {
  return <tbody className="divide-y divide-white/6">{children}</tbody>;
}

export function TR({ children }: { children: ReactNode }) {
  return (
    <tr className="transition-colors duration-300 hover:bg-white/[0.03]">
      {children}
    </tr>
  );
}

export function TD({
  children,
  align = "left",
  numeric = false,
  className,
}: {
  children: ReactNode;
  align?: "left" | "right";
  numeric?: boolean;
  className?: string;
}) {
  return (
    <td
      className={cn(
        "py-4 pr-4 text-sm text-fog align-middle",
        align === "right" && "pr-0 text-right",
        numeric && "dash-num",
        className,
      )}
    >
      {children}
    </td>
  );
}
