import { readdir } from "node:fs/promises";
import path from "node:path";
import { unstable_cache } from "next/cache";
import type { Track } from "@/lib/music/types";
import { DEFAULT_PLAYLIST } from "@/lib/music/playlist";
import { readName } from "@/lib/music/naming";

/**
 * The house library, read from `public/music`.
 *
 * Drop audio files into that folder and they play. No code edit, no manifest to
 * keep in sync — the folder IS the playlist, in filename order. This is
 * deliberately the simplest thing that lets the owner control the music today;
 * the administrator's playlist panel (with upload, reordering and scheduling)
 * replaces this reader without changing anything downstream, because both sides
 * of the seam speak `Track[]`.
 *
 * ── Naming ────────────────────────────────────────────────────────────────
 * `Artist - Title.mp3`  →  artist "Artist",   title "Title"
 * `Title.mp3`           →  artist "Tareq & Co", title "Title"
 *
 * Underscores and hyphens become spaces, so `golden_hour.mp3` reads as
 * "Golden Hour". Track order follows a natural sort, so `10 - x.mp3` lands
 * after `9 - x.mp3` rather than before it.
 *
 * ── Licensing ─────────────────────────────────────────────────────────────
 * Only add music you have the right to stream publicly. See the README in
 * public/music. Nothing here checks that for you, and a takedown on a live
 * storefront is an expensive way to find out.
 */

const MUSIC_DIR = path.join(process.cwd(), "public", "music");

/** Extensions every target browser can decode from a plain <audio> element. */
const PLAYABLE = new Set([".mp3", ".m4a", ".aac", ".ogg", ".oga", ".wav", ".webm", ".flac"]);

async function readLibrary(): Promise<Track[]> {
  let files: string[];
  try {
    files = await readdir(MUSIC_DIR);
  } catch {
    // No folder at all (fresh clone, or a build that excluded it).
    return DEFAULT_PLAYLIST;
  }

  const audio = files
    .filter((f) => PLAYABLE.has(path.extname(f).toLowerCase()))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }));

  if (audio.length === 0) return DEFAULT_PLAYLIST;

  return audio.map((file) => {
    const { title, artist } = readName(file);
    return {
      // Stable across builds so the persisted queue position survives a deploy.
      id: `local:${file}`,
      title,
      artist,
      provider: "local" as const,
      // encodeURIComponent per segment: spaces and apostrophes in filenames are
      // normal and must not break the URL.
      src: `/music/${encodeURIComponent(file)}`,
    };
  });
}

/**
 * Cached so the directory is read once per build rather than per request. The
 * storefront is statically prerendered, so in practice this runs at build time;
 * adding or removing a file needs a redeploy (or `revalidateTag`).
 */
export const MUSIC_LIBRARY_TAG = "site-music-library";

/**
 * Cached in production so the directory is read once per build rather than per
 * request — the storefront is statically prerendered, so in practice it runs at
 * build time and a new song ships with a deploy.
 *
 * NOT cached in development, deliberately. Next's data cache is written to
 * `.next/cache` and therefore survives a dev-server restart, so a cached read
 * would keep serving a library from before you added your music and leave you
 * staring at 404s with no obvious cause. In development the folder is the truth
 * on every refresh.
 */
export const getMusicLibrary =
  process.env.NODE_ENV === "production"
    ? unstable_cache(readLibrary, ["site-music-library"], { tags: [MUSIC_LIBRARY_TAG] })
    : readLibrary;
