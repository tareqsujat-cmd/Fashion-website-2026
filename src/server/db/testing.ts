import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "./schema";

/**
 * A real PostgreSQL instance for tests — embedded (WASM), no Docker, no
 * network, so it runs identically on a laptop and in CI.
 *
 * Critically this applies the *committed migration files*, not a schema push.
 * If a migration is wrong, the tests fail here rather than in production.
 */
export type TestDb = Awaited<ReturnType<typeof createTestDb>>;

export async function createTestDb() {
  const client = await PGlite.create();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: "./drizzle" });
  return { db, client, close: () => client.close() };
}
