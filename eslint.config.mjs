import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
          ignoreRestSiblings: true,
        },
      ],
    },
  },
  {
    // Trust boundary, enforced by lint rather than convention.
    //
    // Client code must never import server-only modules (database client,
    // sessions, secrets). A single stray import would bundle credentials into
    // the browser. Server data reaches the client as props from a Server
    // Component, never by importing across this line.
    files: [
      "src/components/**/*.{ts,tsx}",
      "src/hooks/**/*.ts",
      "src/store/**/*.ts",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/server/*", "@/server/**", "**/server/db/**"],
              message:
                "Client code must not import from src/server (db, auth, secrets). Pass data down from a Server Component instead.",
            },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
