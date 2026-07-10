"use client";

import { FiMusic } from "react-icons/fi";
import { useAudio } from "@/store/useAudio";
import { cn } from "@/lib/utils";

/**
 * Now-playing title/artist. In the collapsed pill it shows a small thumbnail;
 * in the expanded panel the live video is the artwork, so text-only is used.
 */
export default function TrackInfo({
  compact = false,
  showArt = true,
}: {
  compact?: boolean;
  showArt?: boolean;
}) {
  const track = useAudio((s) => s.queue[s.currentIndex]);
  const isPlaying = useAudio((s) => s.isPlaying);
  const error = useAudio((s) => s.error);

  return (
    <div className="flex min-w-0 items-center gap-3">
      {showArt && (
        <div
          className={cn(
            "relative grid shrink-0 place-items-center overflow-hidden rounded-lg bg-charcoal ring-1 ring-white/10",
            compact ? "h-10 w-10" : "h-12 w-12",
          )}
        >
          {track?.artwork ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={track.artwork}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <FiMusic className="text-ash" size={16} />
          )}
          {isPlaying && track && (
            <span className="absolute inset-0 flex items-end justify-center gap-[3px] bg-noir/40 pb-1.5">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="w-[3px] origin-bottom rounded-full bg-gold"
                  style={{
                    height: 10,
                    animation: "eq 900ms ease-in-out infinite",
                    animationDelay: `${i * 160}ms`,
                  }}
                />
              ))}
            </span>
          )}
        </div>
      )}

      <div className="min-w-0">
        <p
          className={cn(
            "truncate font-display text-cream",
            compact ? "text-sm" : "text-base",
          )}
        >
          {track ? track.title : "Nothing playing"}
        </p>
        <p className="truncate font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
          {error ? "Add audio to /public/music" : track ? track.artist : "House playlist"}
        </p>
      </div>
    </div>
  );
}
