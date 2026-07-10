import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

/**
 * Unit + integration test runner.
 *
 * Node environment by default: the tests that matter most for a commerce
 * platform (pricing, the order state machine, RBAC, inventory reservation) are
 * pure logic and must run without a browser, a network, or a payment provider.
 *
 * Database integration tests will run against real Postgres via PGlite — an
 * embedded engine, so no Docker and no network are required in CI.
 */
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
    // Storefront component tests would need jsdom; add a second project when
    // (and only when) we actually have components worth unit-testing.
    exclude: ["node_modules/**", ".next/**"],
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
});
