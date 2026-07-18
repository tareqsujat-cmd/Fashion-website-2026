import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { TONE_CLASS, type Tone } from "./tokens";

/**
 * A metric tile.
 *
 * The number is the loudest thing on it, in the display face and tabular
 * figures so a column of them lines up. Everything else is quiet. A dashboard
 * fails when ten tiles all shout — the hierarchy IS the design.
 */
export function Stat({
  label,
  value,
  sub,
  tone,
  icon,
  href,
}: {
  label: string;
  value: string;
  sub?: string;
  /** Colours only the accent line, never the number — the number stays cream. */
  tone?: Tone;
  icon?: ReactNode;
  href?: string;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
          {label}
        </p>
        {icon && <span className="shrink-0 text-ash">{icon}</span>}
      </div>
      <p className="dash-num mt-3 font-display text-3xl text-cream md:text-[2rem] md:leading-none">
        {value}
      </p>
      {sub && <p className="mt-2 text-[11px] leading-relaxed text-mist">{sub}</p>}
      {tone && (
        <span
          aria-hidden
          className={cn(
            "mt-4 block h-px w-10 rounded-full",
            tone === "gold" && "bg-gold",
            tone === "positive" && "bg-emerald-400/70",
            tone === "warning" && "bg-amber-400/70",
            tone === "danger" && "bg-bordeaux-soft/70",
            tone === "neutral" && "bg-white/20",
          )}
        />
      )}
    </>
  );

  const shell = "dash-surface rounded-2xl p-5 md:p-6";

  // A tile that navigates is a link — not a div with an onClick. Keyboard users
  // and screen readers get this for free, and it costs no JavaScript.
  if (href) {
    return (
      <a href={href} className={cn(shell, "dash-lift block")}>
        {body}
      </a>
    );
  }
  return <div className={shell}>{body}</div>;
}

/* ── Badge ──────────────────────────────────────────────────────────────────*/

export function Badge({
  children,
  tone = "neutral",
  title,
}: {
  children: ReactNode;
  tone?: Tone;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-1 font-sans-luxe text-[9px] uppercase tracking-wide-luxe",
        TONE_CLASS[tone],
      )}
    >
      {children}
    </span>
  );
}
