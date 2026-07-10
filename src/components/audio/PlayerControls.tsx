"use client";

import { FiPlay, FiPause, FiSkipBack, FiSkipForward, FiRepeat, FiShuffle } from "react-icons/fi";
import { useAudio } from "@/store/useAudio";
import { cn } from "@/lib/utils";

/** Transport controls: shuffle · prev · play/pause · next · loop. */
export default function PlayerControls() {
  const isPlaying = useAudio((s) => s.isPlaying);
  const loop = useAudio((s) => s.loop);
  const shuffle = useAudio((s) => s.shuffle);
  const toggle = useAudio((s) => s.toggle);
  const next = useAudio((s) => s.next);
  const prev = useAudio((s) => s.prev);
  const toggleLoop = useAudio((s) => s.toggleLoop);
  const toggleShuffle = useAudio((s) => s.toggleShuffle);

  return (
    <div className="flex items-center justify-between">
      <button
        onClick={toggleShuffle}
        aria-label="Shuffle"
        aria-pressed={shuffle}
        className={cn(
          "grid h-8 w-8 place-items-center rounded-full transition-colors",
          shuffle ? "text-gold" : "text-ash hover:text-cream",
        )}
      >
        <FiShuffle size={14} />
      </button>

      <button
        onClick={() => prev()}
        aria-label="Previous track"
        className="grid h-9 w-9 place-items-center rounded-full text-cream transition-transform hover:scale-110"
      >
        <FiSkipBack size={17} />
      </button>

      <button
        onClick={toggle}
        aria-label={isPlaying ? "Pause" : "Play"}
        className="grid h-12 w-12 place-items-center rounded-full bg-cream text-noir transition-colors hover:bg-gold"
      >
        {isPlaying ? <FiPause size={18} /> : <FiPlay size={18} className="ml-0.5" />}
      </button>

      <button
        onClick={() => next()}
        aria-label="Next track"
        className="grid h-9 w-9 place-items-center rounded-full text-cream transition-transform hover:scale-110"
      >
        <FiSkipForward size={17} />
      </button>

      <button
        onClick={toggleLoop}
        aria-label="Loop"
        aria-pressed={loop}
        className={cn(
          "grid h-8 w-8 place-items-center rounded-full transition-colors",
          loop ? "text-gold" : "text-ash hover:text-cream",
        )}
      >
        <FiRepeat size={14} />
      </button>
    </div>
  );
}
