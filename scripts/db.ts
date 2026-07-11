/**
 * Operational database CLI.
 *
 *   npm run db:migrate                       apply committed migrations
 *   npm run db:seed                          seed roles + permissions (idempotent)
 *   npm run db:admin -- <email> <name>       create an administrator
 *   npm run db:status                        show tables, roles, admins
 *
 * Migrations and admin creation use DIRECT_DATABASE_URL (the non-pooled
 * endpoint): a transaction-mode pooler cannot support the session-level
 * features drizzle-kit's migrator relies on.
 *
 * Nothing here ever prints a password or a TOTP secret to a log file — the
 * generated password and the enrolment URI are printed to the terminal once,
 * and are not stored anywhere else in plaintext.
 */
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { adminUsers, permissions, roles } from "../src/server/db/schema";
import * as schema from "../src/server/db/schema";
import { assignRoles, seedRbac } from "../src/server/auth/seed";
import { hashPassword } from "../src/server/auth/password";
import { generateTotpSecret, totpEnrolmentUri } from "../src/server/auth/totp";
import { ROLE_KEYS } from "../src/server/auth/rbac";

/** Next only loads .env.local automatically; a plain tsx script does not. */
function loadEnv(): void {
  try {
    const text = readFileSync(".env.local", "utf8");
    for (const line of text.split(/\r?\n/)) {
      const m = /^\s*([A-Z_][A-Z0-9_]*)\s*=\s*"?([^"\n\r]*)"?\s*$/.exec(line);
      if (m?.[1] && m[2] !== undefined && !process.env[m[1]]) {
        process.env[m[1]] = m[2];
      }
    }
  } catch {
    /* no .env.local — rely on the real environment (CI, production) */
  }
}

function connect() {
  loadEnv();
  const url =
    process.env["DIRECT_DATABASE_URL"] ?? process.env["DATABASE_URL"];
  if (!url) {
    throw new Error(
      "DIRECT_DATABASE_URL (or DATABASE_URL) is not set. See .env.example.",
    );
  }
  const sql = postgres(url, { ssl: "require", max: 1 });
  return { sql, db: drizzle(sql, { schema }) };
}

/** Human-typable, high-entropy. ~103 bits over a 31-char alphabet. */
function generatePassword(length = 20): string {
  const alphabet = "abcdefghijkmnpqrstuvwxyzACDEFGHJKLMNPQRSTUVWXYZ2345679";
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i]! % alphabet.length];
  }
  return out;
}

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);
  const { sql, db } = connect();

  try {
    switch (command) {
      case "migrate": {
        await migrate(db, { migrationsFolder: "./drizzle" });
        console.log("✅ migrations applied");
        break;
      }

      case "seed": {
        await seedRbac(db);
        const p = await db.select({ key: permissions.key }).from(permissions);
        const r = await db.select({ key: roles.key }).from(roles);
        console.log(`✅ seeded ${r.length} roles, ${p.length} permissions`);
        break;
      }

      case "admin": {
        const email = args[0]?.trim().toLowerCase();
        const name = args.slice(1).join(" ").trim() || "Administrator";
        if (!email || !email.includes("@")) {
          throw new Error('Usage: npm run db:admin -- <email> "<name>"');
        }

        const existing = await db
          .select({ id: adminUsers.id })
          .from(adminUsers)
          .where(eq(adminUsers.email, email))
          .limit(1);
        if (existing.length > 0) {
          throw new Error(`An admin with email ${email} already exists.`);
        }

        // Roles must exist before they can be assigned.
        await seedRbac(db);

        const password = generatePassword();
        const totpSecret = generateTotpSecret();

        const inserted = await db
          .insert(adminUsers)
          .values({
            email,
            name,
            passwordHash: await hashPassword(password),
            totpSecret,
            // Enrolment is completed on first login, when the user proves they
            // can produce a code. Setting totpEnabledAt here would lock them
            // out if they never scanned the QR.
            totpEnabledAt: null,
          })
          .returning({ id: adminUsers.id });

        const id = inserted[0]!.id;
        await assignRoles(db, id, [ROLE_KEYS.ADMINISTRATOR]);

        const uri = totpEnrolmentUri(totpSecret, email);

        console.log("\n✅ Administrator created\n");
        console.log(`   email    : ${email}`);
        console.log(`   password : ${password}`);
        console.log(`   role     : administrator (all permissions)\n`);
        console.log("   Add this to your authenticator app (Google");
        console.log("   Authenticator, Authy, 1Password):\n");
        console.log(`   ${uri}\n`);
        console.log("   ⚠  Shown once. Store the password in a password");
        console.log("      manager and scan the code now.\n");
        break;
      }

      case "status": {
        const tables = await sql<{ table_name: string }[]>`
          select table_name from information_schema.tables
          where table_schema = 'public' order by table_name`;
        const roleRows = await db.select({ key: roles.key }).from(roles);
        const permRows = await db.select({ key: permissions.key }).from(permissions);
        const admins = await db
          .select({ email: adminUsers.email, status: adminUsers.status })
          .from(adminUsers);

        console.log(`tables      : ${tables.length}`);
        console.log(`roles       : ${roleRows.length} (${roleRows.map((r) => r.key).join(", ")})`);
        console.log(`permissions : ${permRows.length}`);
        console.log(`admins      : ${admins.length}`);
        for (const a of admins) console.log(`              - ${a.email} [${a.status}]`);
        break;
      }

      default:
        console.log("Usage: migrate | seed | admin <email> <name> | status");
        process.exitCode = 1;
    }
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().catch((err: unknown) => {
  console.error(`❌ ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
