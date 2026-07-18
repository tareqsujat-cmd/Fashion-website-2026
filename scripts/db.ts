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
import { sweepExpiredOrders } from "../src/server/orders/sweep";
import { hashPassword } from "../src/server/auth/password";
import {
  generateTotpSecret,
  totpEnrolmentUri,
  verifyTotp,
} from "../src/server/auth/totp";
import { ROLE_KEYS } from "../src/server/auth/rbac";
import { writeAudit } from "../src/server/audit/log";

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

      case "seed-catalog": {
        const { seedCatalog } = await import("../src/server/catalog/seed-catalog");
        const r = await seedCatalog(db);
        console.log("\n  ✅ Catalogue seeded\n");
        console.log(`     brands      : ${r.brands}`);
        console.log(`     categories  : ${r.categories}`);
        console.log(`     collections : ${r.collections}`);
        console.log(`     products    : ${r.products}`);
        console.log(`     variants    : ${r.variants}  (each with a SKU + stock)`);
        console.log(`     media       : ${r.media}\n`);
        break;
      }

      case "admin-remove": {
        const email = args[0]?.trim().toLowerCase();
        if (!email) throw new Error("Usage: npm run db:admin-remove -- <email>");

        const rows = await db
          .select({ id: adminUsers.id, name: adminUsers.name })
          .from(adminUsers)
          .where(eq(adminUsers.email, email))
          .limit(1);

        const target = rows[0];
        if (!target) throw new Error(`No admin found with email ${email}`);

        // Guard: never let the last active administrator be deleted. Doing so
        // locks everyone out of the panel with no way back in short of another
        // database script.
        const all = await db
          .select({ id: adminUsers.id })
          .from(adminUsers)
          .where(eq(adminUsers.status, "active"));
        if (all.length <= 1) {
          throw new Error(
            "Refusing to remove the last active administrator — that would lock you out.",
          );
        }

        // Sessions are removed by ON DELETE CASCADE, so any live session for
        // this account dies with it.
        await db.delete(adminUsers).where(eq(adminUsers.id, target.id));

        await writeAudit(db, {
          actorType: "system",
          action: "admin_user.removed",
          entity: "admin_user",
          entityId: target.id,
          before: { email, name: target.name },
        });

        console.log(`\n  ✅ Removed ${email}. Any live session for it is now dead.\n`);
        break;
      }

      case "2fa-qr": {
        const email = args[0]?.trim().toLowerCase();
        if (!email) throw new Error("Usage: npm run db:2fa-qr -- <email>");

        const rows = await db
          .select({
            secret: adminUsers.totpSecret,
            enabledAt: adminUsers.totpEnabledAt,
          })
          .from(adminUsers)
          .where(eq(adminUsers.email, email))
          .limit(1);

        const row = rows[0];
        if (!row) throw new Error(`No admin found with email ${email}`);
        if (!row.secret) throw new Error("That account has no TOTP secret.");

        const uri = totpEnrolmentUri(row.secret, email);
        const qrcode = (await import("qrcode-terminal")).default;

        console.log("\n  Scan this with your authenticator app:\n");
        qrcode.generate(uri, { small: true });
        console.log(`\n  Or enter the key by hand: ${row.secret}`);
        console.log(`  Account: ${email}   Type: Time-based\n`);
        console.log(
          row.enabledAt
            ? "  Two-factor is ALREADY ENFORCED on this account.\n"
            : `  Two-factor is NOT yet enforced. Once the app shows a code:\n\n     npm run db:2fa-enable -- ${email} <the 6 digits>\n`,
        );
        break;
      }

      case "2fa-enable": {
        const email = args[0]?.trim().toLowerCase();
        const code = args[1]?.trim();
        if (!email || !code) {
          throw new Error("Usage: npm run db:2fa-enable -- <email> <6-digit code>");
        }

        const rows = await db
          .select({
            id: adminUsers.id,
            secret: adminUsers.totpSecret,
            enabledAt: adminUsers.totpEnabledAt,
          })
          .from(adminUsers)
          .where(eq(adminUsers.email, email))
          .limit(1);

        const row = rows[0];
        if (!row) throw new Error(`No admin found with email ${email}`);
        if (!row.secret) throw new Error("That account has no TOTP secret.");
        if (row.enabledAt) {
          console.log("  Two-factor is already enforced on this account.");
          break;
        }

        // The point of this whole command: NEVER enable a second factor on a
        // secret the user has not proved they can generate codes from. Doing so
        // locks them out of their own account permanently.
        if (!verifyTotp(row.secret, code, email)) {
          throw new Error(
            "That code is not valid for this secret.\n" +
              "  Check the phone's clock is correct, and that you scanned THIS account's QR.",
          );
        }

        await db
          .update(adminUsers)
          .set({ totpEnabledAt: new Date() })
          .where(eq(adminUsers.id, row.id));

        await writeAudit(db, {
          actorType: "admin",
          actorId: row.id,
          action: "admin.totp.enabled",
          entity: "admin_user",
          entityId: row.id,
        });

        console.log("\n  ✅ Code verified. Two-factor is now ENFORCED.\n");
        console.log("  Signing in now requires your password AND a code.");
        console.log("  If you lose the phone, create a new admin:");
        console.log('     npm run db:admin -- <other@email> "Name"\n');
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

      /**
       * Release stock held by abandoned orders. Safe to run repeatedly — it only
       * touches orders nobody has confirmed, and does nothing when there are none.
       * Run this on a timer if you would rather use system cron than the HTTP
       * endpoint: `* /5 * * * * cd /app && npm run db:sweep`
       */
      case "sweep": {
        const swept = await sweepExpiredOrders(db);
        if (swept.length === 0) {
          console.log("nothing to sweep — no abandoned orders holding stock");
        } else {
          console.log(`swept ${swept.length} abandoned order(s), stock released:`);
          for (const s of swept) console.log(`  - ${s.orderNumber} (was ${s.from})`);
        }
        break;
      }

      default:
        console.log(
          "Usage: migrate | seed | admin <email> <name> | status | sweep",
        );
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
