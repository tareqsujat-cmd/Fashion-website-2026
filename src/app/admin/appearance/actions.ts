"use server";

import { revalidateTag } from "next/cache";
import { requireAdmin } from "@/server/auth/current";
import { ForbiddenError, PERMISSIONS, requirePermission } from "@/server/auth/rbac";
import { siteSettings } from "@/server/db/schema";
import { writeAudit } from "@/server/audit/log";
import { THEME_TAG } from "@/server/dal/theme";
import { DEFAULT_THEME, sanitizeTheme, type ThemeConfig } from "@/lib/theme";

export interface ThemeActionState {
  error?: string;
  success?: string;
}

/**
 * Publish a theme to the live storefront.
 *
 * Authorisation is enforced here AND is the real gate: SETTINGS_WRITE. The
 * posted theme is never trusted — `sanitizeTheme` clamps every dial and rejects
 * any unknown preset or malformed colour, so a hand-crafted request cannot push
 * the store into an unreadable or frame-dropping state. One upsert into the
 * singleton row, one audit line, then the `site-theme` tag is revalidated so
 * every route picks up the new look on its next render.
 */
async function persist(theme: ThemeConfig): Promise<ThemeActionState> {
  const { db, principal } = await requireAdmin();

  try {
    requirePermission(principal, PERMISSIONS.SETTINGS_WRITE);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return { error: "Your role does not permit changing the site appearance." };
    }
    throw err;
  }

  const clean = sanitizeTheme(theme);

  await db
    .insert(siteSettings)
    .values({ id: 1, theme: clean, updatedBy: principal.adminUserId })
    .onConflictDoUpdate({
      target: siteSettings.id,
      set: { theme: clean, updatedAt: new Date(), updatedBy: principal.adminUserId },
    });

  await writeAudit(db, {
    actorType: "admin",
    actorId: principal.adminUserId,
    action: "site_settings.theme.published",
    entity: "site_settings",
    entityId: "1",
    after: clean,
  });

  // Second arg is the stale-while-revalidate window; "max" serves the previous
  // theme until the next render has the new one, so no route ever blocks.
  revalidateTag(THEME_TAG, "max");
  return { success: "Published. The storefront now wears this theme." };
}

export async function publishTheme(theme: ThemeConfig): Promise<ThemeActionState> {
  return persist(theme);
}

export async function resetTheme(): Promise<ThemeActionState> {
  const res = await persist(DEFAULT_THEME);
  return res.error ? res : { success: "Reset to the house default." };
}
