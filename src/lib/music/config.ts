import type { Track } from "./types";

/**
 * The house sound settings — one serialisable object the administrator edits
 * and the storefront reads, stored alongside the theme on the singleton
 * `site_settings` row.
 *
 * Pure data: no framework or server imports, so the admin editor and the
 * server DAL share it exactly as `lib/theme.ts` does for the palette.
 *
 * `playlist` holds ORDERED track ids. It is the published running order, and
 * anything in the library but not in this list simply does not play — so
 * "remove from the playlist" never means "delete the file". An empty list means
 * "everything in the library, in filename order", which is the sane default for
 * a shop that has just dropped its first few songs in.
 */
export interface MusicConfig {
  /** Show the player at all. Off means the storefront is silent furniture-free. */
  enabled: boolean;
  /** Attempt playback on arrival. Browsers may still refuse — see MoltenPlayer. */
  autoplay: boolean;
  /** 0..1, applied on a visitor's first ever visit. */
  defaultVolume: number;
  /** Ordered track ids. Empty = the whole library, in filename order. */
  playlist: string[];
  /** Which track opens the house. null = the first in the running order. */
  openingTrackId: string | null;
}

export const DEFAULT_MUSIC: MusicConfig = {
  enabled: true,
  autoplay: false,
  defaultVolume: 0.6,
  playlist: [],
  openingTrackId: null,
};

const clamp01 = (n: unknown, fallback: number): number =>
  typeof n === "number" && Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : fallback;

const idList = (v: unknown): string[] =>
  Array.isArray(v)
    ? // De-duplicated: a repeated id would play the same file twice in one pass
      // and make "which one is current?" ambiguous in the queue panel.
      [...new Set(v.filter((x): x is string => typeof x === "string" && x.length > 0))].slice(0, 500)
    : [];

/**
 * Clamp anything that arrives from the client into a shape the storefront can
 * render. Never throws: a malformed blob degrades to the house default rather
 * than 500-ing every route.
 */
export function sanitizeMusic(input: unknown): MusicConfig {
  if (!input || typeof input !== "object") return DEFAULT_MUSIC;
  const raw = input as Partial<MusicConfig>;
  const opening = typeof raw.openingTrackId === "string" && raw.openingTrackId ? raw.openingTrackId : null;
  return {
    enabled: raw.enabled !== false,
    autoplay: raw.autoplay === true,
    defaultVolume: clamp01(raw.defaultVolume, DEFAULT_MUSIC.defaultVolume),
    playlist: idList(raw.playlist),
    openingTrackId: opening,
  };
}

/**
 * Turn the library plus the published settings into what the player actually
 * receives: a running order and the index that opens.
 *
 * Resolution is deliberately forgiving, because the library and the settings
 * drift apart the moment someone renames a file. Ids in the playlist that no
 * longer exist are dropped; if that leaves nothing at all, the whole library
 * plays rather than silence. An opening track that has vanished falls back to
 * the first in the order.
 */
export function resolveQueue(
  library: Track[],
  config: MusicConfig,
): { queue: Track[]; startIndex: number } {
  const byId = new Map(library.map((t) => [t.id, t]));

  const chosen = config.playlist.map((id) => byId.get(id)).filter((t): t is Track => Boolean(t));
  const queue = chosen.length > 0 ? chosen : library;

  const startIndex = config.openingTrackId
    ? Math.max(
        0,
        queue.findIndex((t) => t.id === config.openingTrackId),
      )
    : 0;

  return { queue, startIndex };
}
