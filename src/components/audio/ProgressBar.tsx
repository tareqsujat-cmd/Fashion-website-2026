"use client";

import { useAudio } from "@/store/useAudio";
import { formatTime } from "@/lib/utils";

/** Seekable progress bar with elapsed / remaining time. */
export default function ProgressBar() {
  const currentTime = useAudio((s) => s.currentTime);
  const duration = useAudio((s) => s.duration);
  const seek = useAudio((s) => s.seek);

  const pct = duration > 0 ? (currentTime / duration) * 100 : 0;
  const remaining = duration > 0 ? duration - currentTime : 0;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="group relative flex h-4 items-center">
        {/* track */}
        <div className="absolute inset-x-0 h-1 rounded-full bg-white/12" />
        {/* fill */}
        <div
          className="absolute h-1 rounded-full bg-gold"
          style={{ width: `${pct}%` }}
        />
        {/* thumb */}
        <span
          className="absolute h-3 w-3 -translate-x-1/2 rounded-full bg-cream opacity-0 shadow transition-opacity group-hover:opacity-100"
          style={{ left: `${pct}%` }}
        />
        <input
          type="range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={Math.min(currentTime, duration || 0)}
          onChange={(e) => seek(Number(e.target.value))}
          aria-label="Seek"
          disabled={duration === 0}
          className="absolute inset-0 w-full cursor-pointer appearance-none bg-transparent opacity-0"
        />
      </div>
      <div className="flex justify-between font-sans-luxe text-[10px] tabular-nums text-ash">
        <span>{formatTime(currentTime)}</span>
        <span>-{formatTime(remaining)}</span>
      </div>
    </div>
  );
}
