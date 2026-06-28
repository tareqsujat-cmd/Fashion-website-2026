import { cn } from "@/lib/utils";

/** Half-step star rating, gold on charcoal. */
export default function Stars({
  rating,
  className,
  size = 14,
}: {
  rating: number;
  className?: string;
  size?: number;
}) {
  return (
    <div
      className={cn("inline-flex items-center gap-0.5", className)}
      aria-label={`Rated ${rating} out of 5`}
    >
      {Array.from({ length: 5 }).map((_, i) => {
        const fill = Math.max(0, Math.min(1, rating - i));
        return (
          <span
            key={i}
            className="relative inline-block"
            style={{ width: size, height: size }}
            aria-hidden
          >
            <Star className="absolute inset-0 text-white/20" size={size} />
            <span
              className="absolute inset-0 overflow-hidden"
              style={{ width: `${fill * 100}%` }}
            >
              <Star className="text-gold" size={size} />
            </span>
          </span>
        );
      })}
    </div>
  );
}

function Star({ className, size }: { className?: string; size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
    >
      <path d="M12 2l2.95 6.18 6.8.62-5.13 4.49 1.54 6.66L12 16.9l-6.16 3.05 1.54-6.66L2.25 8.8l6.8-.62L12 2z" />
    </svg>
  );
}
