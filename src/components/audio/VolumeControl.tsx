"use client";

import { FiVolume2, FiVolume1, FiVolumeX } from "react-icons/fi";
import { useAudio } from "@/store/useAudio";

/** Mute toggle + volume slider. */
export default function VolumeControl() {
  const volume = useAudio((s) => s.volume);
  const muted = useAudio((s) => s.muted);
  const setVolume = useAudio((s) => s.setVolume);
  const toggleMute = useAudio((s) => s.toggleMute);

  const effective = muted ? 0 : volume;
  const Icon = effective === 0 ? FiVolumeX : effective < 0.5 ? FiVolume1 : FiVolume2;

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={toggleMute}
        aria-label={muted ? "Unmute" : "Mute"}
        className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-cream transition-colors hover:text-gold"
      >
        <Icon size={15} />
      </button>
      <input
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={effective}
        onChange={(e) => setVolume(Number(e.target.value))}
        aria-label="Volume"
        className="h-1 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-gold"
        style={{
          background: `linear-gradient(to right, var(--color-gold) ${effective * 100}%, rgba(255,255,255,0.15) ${effective * 100}%)`,
        }}
      />
    </div>
  );
}
