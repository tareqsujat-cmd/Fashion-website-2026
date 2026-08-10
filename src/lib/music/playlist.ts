import type { Track } from "./types";
import { makeCover } from "./cover";

/**
 * The house queue, until an administrator publishes one.
 *
 * All three entries are the built-in generative synth (see synthProvider.ts):
 * no files to ship, no rights to clear, nothing to license, and the player is
 * never empty on a fresh install. They are real tracks, not placeholders — the
 * transport, the queue and the field all exercise properly against them.
 *
 * To play your own licensed audio before the admin panel lands, add entries with
 * `provider: "local"` and a `src` of `/music/<file>.mp3` (drop the file in
 * public/music — see the README there for the licensing rules).
 */
export const DEFAULT_PLAYLIST: Track[] = [
  {
    id: "aurora",
    title: "Aurora",
    artist: "House Sessions",
    artwork: makeCover("#E2C48E"),
    provider: "synth",
    src: "aurora",
  },
  {
    id: "noir-velvet",
    title: "Noir Velvet",
    artist: "House Sessions",
    artwork: makeCover("#97753F"),
    provider: "synth",
    src: "noir-velvet",
  },
  {
    id: "gold-hour",
    title: "Gold Hour",
    artist: "House Sessions",
    artwork: makeCover("#C9A265"),
    provider: "synth",
    src: "gold-hour",
  },
];
