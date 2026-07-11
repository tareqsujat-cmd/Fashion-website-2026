"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/server/db/client";
import { adminUsers } from "@/server/db/schema";
import {
  createAdminSession,
  verifyAdminLogin,
} from "@/server/auth/login";
import { verifyTotp } from "@/server/auth/totp";
import { ADMIN_COOKIE, adminCookieOptions } from "@/server/auth/session";
import { writeAudit } from "@/server/audit/log";

/**
 * Admin sign-in.
 *
 * Deliberate properties:
 *  - Every failure returns the SAME message. The reason is written to the audit
 *    log, never shown to the browser: distinguishing "no such user" from "wrong
 *    password" from "locked" hands an attacker a free account oracle.
 *  - The session cookie is issued only after BOTH factors pass.
 *  - `redirect()` throws (it raises NEXT_REDIRECT), so it must be called
 *    outside any try/catch or the catch would swallow the navigation.
 */

const GENERIC_ERROR = "Those details were not recognised.";

const schema = z.object({
  // z.string().email() is deprecated in zod 4 in favour of the top-level z.email().
  email: z.email().trim().toLowerCase(),
  password: z.string().min(1),
  // Optional in transport; the SERVER decides whether it is actually required,
  // based on whether the account has TOTP enrolled. Never the form.
  totp: z.string().trim().optional(),
});

export interface LoginState {
  error?: string;
  /** Echoed back so a failed attempt does not clear the email field. */
  email?: string;
}

export async function loginAction(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const parsed = schema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    totp: formData.get("totp") ?? undefined,
  });

  if (!parsed.success) return { error: GENERIC_ERROR };
  const { email, password, totp } = parsed.data;

  const db = getDb();
  const hdrs = await headers();
  const ip = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  const userAgent = hdrs.get("user-agent");

  const result = await verifyAdminLogin(db, email, password);

  if (!result.ok) {
    await writeAudit(db, {
      actorType: "system",
      action: "admin.login.failed",
      entity: "admin_user",
      entityId: email,
      after: { reason: result.reason }, // the real reason lives here, not in the UI
      ip,
      userAgent,
    });
    return { error: GENERIC_ERROR, email };
  }

  // ── Second factor ──
  // The password being correct is NOT sufficient. If the account has TOTP
  // enrolled, a missing or wrong code fails the whole attempt — no session is
  // issued, and the message is the same one a wrong password gets, so a
  // correct password is never confirmed to someone who lacks the phone.
  if (result.requiresTotp) {
    const rows = await db
      .select({ secret: adminUsers.totpSecret })
      .from(adminUsers)
      .where(eq(adminUsers.id, result.adminUserId))
      .limit(1);

    const secret = rows[0]?.secret;
    if (!totp || !secret || !verifyTotp(secret, totp, email)) {
      await writeAudit(db, {
        actorType: "admin",
        actorId: result.adminUserId,
        action: "admin.login.totp_failed",
        entity: "admin_user",
        entityId: result.adminUserId,
        ip,
        userAgent,
      });
      return { error: GENERIC_ERROR, email };
    }
  }

  // ── Both factors satisfied: issue the session ──
  const { token, expiresAt } = await createAdminSession(db, result.adminUserId, {
    ip,
    userAgent,
  });

  const jar = await cookies(); // async in this version of Next
  jar.set(ADMIN_COOKIE, token, adminCookieOptions(expiresAt));

  await writeAudit(db, {
    actorType: "admin",
    actorId: result.adminUserId,
    action: "admin.login.success",
    entity: "admin_user",
    entityId: result.adminUserId,
    ip,
    userAgent,
  });

  // Outside any try/catch — redirect() works by throwing.
  redirect("/admin");
}

export async function logoutAction(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value;

  if (token) {
    const db = getDb();
    const { revokeSession } = await import("@/server/auth/principal");
    await revokeSession(db, token);
  }

  jar.delete(ADMIN_COOKIE);
  redirect("/admin/login");
}
