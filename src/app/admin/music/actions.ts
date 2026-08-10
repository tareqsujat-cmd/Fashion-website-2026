"use server";

import { revalidateTag } from "next/cache";
import { requireAdmin } from "@/server/auth/current";
import { ForbiddenError, PERMISSIONS, requirePermission } from "@/server/auth/rbac";
import { siteSettings } from "@/server/db/schema";
import { writeAudit } from "@/server/audit/log";
import { MUSIC_TAG } from "@/server/dal/music";
import { MUSIC_LIBRARY_TAG } from "@/server/music/library";
import { getActiveTheme } from "@/server/dal/theme";
import { DEFAULT_MUSIC, sanitizeMusic, type MusicConfig } from "@/lib/music/config";

export interface MusicActionState {
  error?: string;
  success?: string;
}

/**
 * Publish the house sound to the live storefront.
 *
 * Authorisation is enforced here AND is the real gate: SETTINGS_WRITE. The
 * posted config is never trusted — `sanitizeMusic` clamps the volume, drops
 * duplicate and non-string ids and caps the list length, so a hand-crafted
 * request cannot push a hostile playlist at customers.
 *
 * The upsert has to supply `theme` as well, because the row is a singleton with
 * a NOT NULL theme: an INSERT that had to create the row would otherwise
 * violate the constraint. On the far more common UPDATE path only `music` is
 * touched, so publishing a playlist can never quietly overwrite the palette.
 */
async function persist(config: MusicConfig, action: string): Promise<MusicActionState> {
  const { db, principal } = await requireAdmin();

  try {
    requirePermission(principal, PERMISSIONS.SETTINGS_WRITE);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return { error: "Your role does not permit changing the house sound." };
    }
    throw err;
  }

  const clean = sanitizeMusic(config);
  const theme = await getActiveTheme();

  await db
    .insert(siteSettings)
    .values({ id: 1, theme, music: clean, updatedBy: principal.adminUserId })
    .onConflictDoUpdate({
      target: siteSettings.id,
      set: { music: clean, updatedAt: new Date(), updatedBy: principal.adminUserId },
    });

  await writeAudit(db, {
    actorType: "admin",
    actorId: principal.adminUserId,
    action,
    entity: "site_settings",
    entityId: "1",
    after: clean,
  });

  // "max" serves the previous settings until the next render has the new ones,
  // so no storefront route ever blocks on a publish.
  revalidateTag(MUSIC_TAG, "max");
  // The folder listing too: publishing is the moment an administrator expects
  // the storefront to agree with what they were just looking at, and a stale
  // listing here means a renamed file 404s for every customer.
  revalidateTag(MUSIC_LIBRARY_TAG, "max");
  return { success: "Published. The house is playing this now." };
}

export async function publishMusic(config: MusicConfig): Promise<MusicActionState> {
  return persist(config, "site_settings.music.published");
}

export async function resetMusic(): Promise<MusicActionState> {
  return persist(DEFAULT_MUSIC, "site_settings.music.reset");
}
