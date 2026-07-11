import { eq, inArray } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import {
  adminUserRoles,
  permissions,
  rolePermissions,
  roles,
} from "../db/schema";
import type * as schema from "../db/schema";
import { PERMISSIONS, ROLE_KEYS, ROLE_PERMISSIONS } from "./rbac";
import type { Permission, RoleKey } from "./rbac";

/**
 * The shared base class both drivers extend — postgres-js in production, PGlite
 * in tests. So the exact same code is exercised by both.
 *
 * Deliberately NOT a union (`PostgresJsDatabase | PgliteDatabase`): TypeScript
 * resolves a method call on a union to the *intersection* of its signatures, and
 * where the overloads differ — `.returning()`, `.onConflictDoNothing()` — the
 * call is rejected outright ("Expected 0 arguments, but got 1"). The common base
 * has one signature each, so it just works.
 */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

/**
 * Idempotent RBAC bootstrap.
 *
 * Roles and permissions are *code*, not user data: versioned with the
 * application, reviewed in pull requests, re-applied on every deploy. Safe to
 * run repeatedly — it inserts what is missing and rewrites each role's
 * permission mapping to match `rbac.ts`, which remains the single source of
 * truth. A permission deleted from `rbac.ts` is therefore genuinely revoked,
 * rather than lingering in the database forever.
 */
export async function seedRbac(db: Db): Promise<void> {
  const permissionKeys = Object.values(PERMISSIONS);
  await db
    .insert(permissions)
    .values(permissionKeys.map((key) => ({ key })))
    .onConflictDoNothing({ target: permissions.key });

  const roleKeys = Object.values(ROLE_KEYS);
  await db
    .insert(roles)
    .values(roleKeys.map((key) => ({ key, name: toTitle(key) })))
    .onConflictDoNothing({ target: roles.key });

  const permRows = await db
    .select({ id: permissions.id, key: permissions.key })
    .from(permissions);
  const roleRows = await db
    .select({ id: roles.id, key: roles.key })
    .from(roles);

  const permIdByKey = new Map(permRows.map((r) => [r.key, r.id]));

  for (const role of roleRows) {
    const wanted = ROLE_PERMISSIONS[role.key as RoleKey] as
      | readonly Permission[]
      | undefined;
    if (!wanted) continue;

    await db.delete(rolePermissions).where(eq(rolePermissions.roleId, role.id));

    const values = wanted
      .map((key) => permIdByKey.get(key))
      .filter((id): id is string => id !== undefined)
      .map((permissionId) => ({ roleId: role.id, permissionId }));

    if (values.length > 0) {
      await db.insert(rolePermissions).values(values).onConflictDoNothing();
    }
  }
}

/** Grant roles to an admin user by role key. Idempotent. */
export async function assignRoles(
  db: Db,
  adminUserId: string,
  roleKeys: readonly RoleKey[],
): Promise<void> {
  if (roleKeys.length === 0) return;

  const rows = await db
    .select({ id: roles.id })
    .from(roles)
    .where(inArray(roles.key, [...roleKeys]));

  if (rows.length === 0) return;

  await db
    .insert(adminUserRoles)
    .values(rows.map((r) => ({ adminUserId, roleId: r.id })))
    .onConflictDoNothing();
}

function toTitle(key: string): string {
  return key
    .split("_")
    .map((w) => (w.length > 0 ? w[0]!.toUpperCase() + w.slice(1) : w))
    .join(" ");
}
