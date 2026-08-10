import { unstable_cache } from "next/cache";
import { getDb } from "../db/client";
import { siteSettings } from "../db/schema";
import { DEFAULT_MUSIC, sanitizeMusic, type MusicConfig } from "@/lib/music/config";

/**
 * The published music settings.
 *
 * PUBLIC read — no auth, called from the root layout on every route, so it is
 * cached and tagged exactly like the theme: the storefront stays statically
 * prerenderable, the database is not touched per request, and publishing from
 * the admin panel calls `revalidateTag(MUSIC_TAG)`.
 *
 * Same two safeguards as the theme DAL: an unreachable database (a build with
 * no DB) or a malformed blob falls back to the house default. A storefront that
 * plays the default playlist is fine; a 500 on every route is not.
 */
export const MUSIC_TAG = "site-music";

export const getMusicConfig = unstable_cache(
  async (): Promise<MusicConfig> => {
    try {
      const db = getDb();
      const rows = await db.select({ music: siteSettings.music }).from(siteSettings).limit(1);
      const stored = rows[0]?.music;
      return stored ? sanitizeMusic(stored) : DEFAULT_MUSIC;
    } catch {
      return DEFAULT_MUSIC;
    }
  },
  ["site-music-config"],
  { tags: [MUSIC_TAG] },
);
