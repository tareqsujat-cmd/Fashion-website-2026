import { unstable_cache } from "next/cache";
import { getDb } from "../db/client";
import { siteSettings } from "../db/schema";
import { DEFAULT_THEME, sanitizeTheme, type ThemeConfig } from "@/lib/theme";

/**
 * The active storefront theme.
 *
 * PUBLIC read — no auth. Called from the root layout on every route, so it is
 * wrapped in the persistent cache and tagged `site-theme`: the storefront stays
 * statically prerenderable, the database is not touched per request, and a
 * publish in the admin panel calls `revalidateTag("site-theme")` to refresh it.
 *
 * Two safeguards: if the database is unreachable (e.g. a build with no DB) or
 * the stored blob is malformed, it falls back to the house default rather than
 * throwing — a themeless page is fine; a 500 on every route is not.
 */
export const THEME_TAG = "site-theme";

export const getActiveTheme = unstable_cache(
  async (): Promise<ThemeConfig> => {
    try {
      const db = getDb();
      const rows = await db
        .select({ theme: siteSettings.theme })
        .from(siteSettings)
        .limit(1);
      const stored = rows[0]?.theme;
      return stored ? sanitizeTheme(stored) : DEFAULT_THEME;
    } catch {
      return DEFAULT_THEME;
    }
  },
  ["site-theme"],
  { tags: [THEME_TAG] },
);
