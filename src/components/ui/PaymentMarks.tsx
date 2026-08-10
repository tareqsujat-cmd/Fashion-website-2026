import { cn } from "@/lib/utils";

/**
 * Accepted payment methods, as quiet text marks in (lightened) brand hues —
 * recognition is the trust signal, so the names carry their own colours,
 * sized small enough to read as reassurance rather than advertising.
 * Deliberately text, not logos: a wrong or stretched logo reads as fake,
 * which is worse than no logo at all.
 */
const MARKS = [
  { label: "bKash", color: "#F077B4" },
  { label: "Nagad", color: "#F5854F" },
  { label: "Rocket", color: "#C9A0DC" },
  { label: "Visa", color: "#B9C6EF" },
  { label: "Mastercard", color: "#F0C689" },
] as const;

export default function PaymentMarks({ className }: { className?: string }) {
  return (
    <ul
      aria-label="Accepted payment methods"
      className={cn("flex flex-wrap items-center gap-2", className)}
    >
      {MARKS.map((m) => (
        <li
          key={m.label}
          className="rounded-md border border-cream/10 bg-cream/5 px-2.5 py-1 font-sans-luxe text-[9px] font-semibold tracking-wide"
          style={{ color: m.color }}
        >
          {m.label}
        </li>
      ))}
    </ul>
  );
}
