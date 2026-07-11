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
    // Migrations must use the DIRECT endpoint, not the pooled one: drizzle-kit
    // needs session-level features that a transaction-mode pooler cannot
    // provide. Falls back to DATABASE_URL for setups without a pooler, and to a
    // placeholder so that merely importing this config never requires env vars.
    url:
      process.env.DIRECT_DATABASE_URL ??
      process.env.DATABASE_URL ??
      "postgres://localhost:5432/placeholder",
  },
  strict: true,
  verbose: true,
} satisfies Config;
