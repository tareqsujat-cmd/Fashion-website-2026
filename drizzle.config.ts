import type { Config } from "drizzle-kit";

/**
 * Migrations are generated as SQL files and committed. They are never applied
 * with `push` against a real database — `push` diffs live schema and will
 * happily drop a column. Generated SQL is reviewable in a pull request, runs
 * identically in CI and production, and is the artefact the tests execute.
 */
export default {
  schema: "./src/server/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgres://localhost:5432/placeholder",
  },
  strict: true,
  verbose: true,
} satisfies Config;
