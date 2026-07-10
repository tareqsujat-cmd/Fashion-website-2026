"use client";

import { FiMusic, FiPlay } from "react-icons/fi";
import { HiHeart, HiOutlineHeart } from "react-icons/hi2";
import { useAudio } from "@/store/useAudio";
import { cn } from "@/lib/utils";

/** The house playlist / queue. Click a track to play it. */
export default function QueuePanel() {
  const queue = useAudio((s) => s.queue);
  const currentIndex = useAudio((s) => s.currentIndex);
  const isPlaying = useAudio((s) => s.isPlaying);
  const playAt = useAudio((s) => s.playAt);
  const favorites = useAudio((s) => s.favorites);
  const toggleFavorite = useAudio((s) => s.toggleFavorite);
  const loading = useAudio((s) => s.libraryLoading);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">Playlist</span>
        <span className="flex items-center gap-1.5 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
          {loading && <span className="h-2.5 w-2.5 animate-spin rounded-full border border-white/20 border-t-gold" />}
          {loading ? "Loading" : `${queue.length} tracks`}
        </span>
      </div>

      {queue.length === 0 ? (
        <p className="rounded-lg border border-dashed border-white/12 p-4 text-center text-[11px] leading-relaxed text-ash">
          Add your licensed tracks in <span className="text-cream">src/lib/music/playlist.ts</span>.
        </p>
      ) : (
        <ul className="flex max-h-56 flex-col gap-1 overflow-y-auto" aria-label="Playlist">
          {queue.map((track, i) => {
            const active = i === currentIndex;
            const fav = favorites.some((f) => f.id === track.id);
            return (
              <li key={track.id}>
                <div
                  className={cn(
                    "group flex items-center gap-2.5 rounded-lg p-1.5 transition-colors",
                    active ? "bg-gold/10" : "hover:bg-white/5",
                  )}
                >
                  <button
                    onClick={() => playAt(i)}
                    aria-label={`Play ${track.title} by ${track.artist}`}
                    aria-current={active}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    <span className="relative grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-md bg-charcoal ring-1 ring-white/10">
                      {track.artwork ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={track.artwork} alt="" loading="lazy" className="h-full w-full object-cover" />
                      ) : (
                        <FiMusic size={13} className="text-ash" />
                      )}
                      <span className="absolute inset-0 grid place-items-center bg-noir/50 opacity-0 transition-opacity group-hover:opacity-100">
                        <FiPlay size={13} className="ml-0.5 text-cream" />
                      </span>
                    </span>
                    <span className="min-w-0">
                      <span className={cn("block truncate text-[13px]", active ? "text-gold" : "text-cream")}>{track.title}</span>
                      <span className="block truncate font-sans-luxe text-[9px] uppercase tracking-wide-luxe text-ash">{track.artist}</span>
                    </span>
                  </button>

                  {active && isPlaying && (
                    <span className="flex shrink-0 items-end gap-[2px]" aria-hidden>
                      {[0, 1, 2].map((b) => (
                        <span key={b} className="w-[2px] origin-bottom rounded-full bg-gold" style={{ height: 9, animation: "eq 900ms ease-in-out infinite", animationDelay: `${b * 160}ms` }} />
                      ))}
                    </span>
                  )}

                  <button
                    onClick={() => toggleFavorite(track)}
                    aria-label={fav ? "Remove from favourites" : "Add to favourites"}
                    aria-pressed={fav}
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-ash opacity-0 transition-opacity hover:text-gold group-hover:opacity-100 aria-pressed:opacity-100"
                  >
                    {fav ? <HiHeart className="text-gold" size={13} /> : <HiOutlineHeart size={13} />}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
