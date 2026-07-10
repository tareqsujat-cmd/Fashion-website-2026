import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

/**
 * Production database client.
 *
 * SERVER ONLY. `src/components/**` is forbidden from importing anything under
 * `src/server/**` by an ESLint rule (`no-restricted-imports`), because a single
 * stray import would bundle DATABASE_URL into the browser.
 *
 * The connection is created lazily so that importing this module (e.g. during a
 * build that never touches the database) does not require DATABASE_URL to be
 * set. Tests never reach this file at all — they use PGlite.
 */

let cached: ReturnType<typeof drizzle<typeof schema>> | undefined;

export function getDb() {
  if (cached) return cached;

  const url = process.env["DATABASE_URL"];
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Server-side database access requires it.",
    );
  }

  // `prepare: false` is required by transaction-mode connection poolers
  // (PgBouncer, Neon's pooled endpoint), which cannot support prepared
  // statements pinned to a session.
  const sql = postgres(url, { prepare: false });
  cached = drizzle(sql, { schema });
  return cached;
}

export type Database = ReturnType<typeof getDb>;
export { schema };
