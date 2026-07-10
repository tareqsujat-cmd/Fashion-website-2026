"use client";

import { motion } from "motion/react";
import { FiPlay, FiPause, FiChevronDown, FiChevronUp } from "react-icons/fi";
import { HiHeart, HiOutlineHeart } from "react-icons/hi2";
import { useMusicEngine } from "@/hooks/useMusicEngine";
import { useAudio } from "@/store/useAudio";
import { useMounted } from "@/hooks/useMounted";
import { cn } from "@/lib/utils";
import TrackInfo from "./TrackInfo";
import PlayerControls from "./PlayerControls";
import ProgressBar from "./ProgressBar";
import VolumeControl from "./VolumeControl";
import QueuePanel from "./QueuePanel";
import PlayerFX from "./PlayerFX";

/**
 * Premium ambient player — floating glass dock, bottom-left, mounted once in the
 * root layout so playback persists across route changes. Powered by a legal,
 * provider-abstracted engine (self-hosted/licensed audio by default).
 */
export default function AudioPlayer() {
  const mounted = useMounted();
  useMusicEngine();

  const expanded = useAudio((s) => s.expanded);
  const setExpanded = useAudio((s) => s.setExpanded);
  const isPlaying = useAudio((s) => s.isPlaying);
  const toggle = useAudio((s) => s.toggle);
  const hasTrack = useAudio((s) => s.queue.length > 0);
  const currentTrack = useAudio((s) => s.queue[s.currentIndex]);
  const isFavorite = useAudio((s) => !!currentTrack && s.favorites.some((f) => f.id === currentTrack.id));
  const toggleFavorite = useAudio((s) => s.toggleFavorite);

  return (
    <div
      className="fixed z-[75]"
      style={{
        left: "max(1.25rem, env(safe-area-inset-left))",
        bottom: "max(1.25rem, env(safe-area-inset-bottom))",
        visibility: mounted ? "visible" : "hidden",
      }}
    >
      <motion.div
        layout
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className={cn("relative overflow-hidden glass shadow-luxe", expanded ? "w-[min(20rem,calc(100vw-2.5rem))] rounded-2xl p-4" : "rounded-full p-2")}
      >
        {/* Audio-reactive laser + glitter backdrop (behind the controls). */}
        <PlayerFX />

        {expanded ? (
          <motion.div layout="position" className="relative z-10 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-2">
              <TrackInfo />
              <div className="flex shrink-0 items-center">
                {hasTrack && (
                  <button
                    onClick={() => currentTrack && toggleFavorite(currentTrack)}
                    aria-label={isFavorite ? "Remove from favourites" : "Add to favourites"}
                    aria-pressed={isFavorite}
                    className="grid h-8 w-8 place-items-center rounded-full text-cream transition-colors hover:text-gold"
                  >
                    {isFavorite ? <HiHeart className="text-gold" size={16} /> : <HiOutlineHeart size={16} />}
                  </button>
                )}
                <button
                  onClick={() => setExpanded(false)}
                  aria-label="Collapse player"
                  className="grid h-8 w-8 place-items-center rounded-full text-ash transition-colors hover:text-cream"
                >
                  <FiChevronDown size={16} />
                </button>
              </div>
            </div>

            {hasTrack && (
              <>
                <ProgressBar />
                <PlayerControls />
                <div className="border-t border-white/10 pt-3">
                  <VolumeControl />
                </div>
              </>
            )}

            <div className={cn(hasTrack && "border-t border-white/10 pt-3")}>
              <QueuePanel />
            </div>
          </motion.div>
        ) : (
          <div className="relative z-10 flex items-center gap-2">
            <button
              onClick={hasTrack ? toggle : () => setExpanded(true)}
              aria-label={!hasTrack ? "Open music player" : isPlaying ? "Pause" : "Play"}
              data-cursor=""
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-cream text-noir transition-colors hover:bg-gold"
            >
              {hasTrack && isPlaying ? <FiPause size={16} /> : <FiPlay size={16} className="ml-0.5" />}
            </button>

            <div className="hidden max-w-[9rem] pr-1 sm:block">
              <TrackInfo compact />
            </div>

            <button
              onClick={() => setExpanded(true)}
              aria-label="Expand music player"
              data-cursor=""
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-ash transition-colors hover:text-cream"
            >
              <FiChevronUp size={16} />
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
}
