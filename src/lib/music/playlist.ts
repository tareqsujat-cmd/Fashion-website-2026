import type { Track } from "./types";
import { makeCover } from "./cover";

/**
 * Initial queue shown before the web library loads.
 *
 * On mount the app fetches a live set of streamable tracks from Audius
 * (see hooks/useMusicEngine.ts + lib/music/audius.ts) and replaces this — so the
 * bar fills with real web music automatically, no files to manage. This one
 * synth entry is the always-playable fallback if Audius is unreachable, and it
 * stays pinned at the end of the live queue.
 *
 * Prefer your own licensed files instead? Add `provider: "local"` tracks whose
 * `src` points at `/music/<file>.mp3` (drop the file in public/music).
 */
export const DEFAULT_PLAYLIST: Track[] = [
  {
    id: "ambience",
    title: "House Ambience",
    artist: "Generative",
    artwork: makeCover("#e6b45a"),
    provider: "synth",
    src: "aurora",
  },
];

/** The synth fallback, appended to the end of the fetched web queue. */
export const SYNTH_FALLBACK: Track = DEFAULT_PLAYLIST[0];
