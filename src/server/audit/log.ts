import { auditLogs } from "../db/schema";
import type { Db } from "../auth/seed";

/**
 * Append-only audit trail.
 *
 * Every privileged mutation writes exactly one row. This is the record you will
 * reach for when a customer disputes a refund, when a price changes
 * inexplicably, or when an account is compromised — so it must be written in
 * the same transaction as the mutation it describes, never "best effort" after
 * the fact.
 *
 * `before`/`after` carry only the columns that changed. Never write card data,
 * password hashes, or session tokens here.
 */
export type ActorType = "admin" | "customer" | "system";

export interface AuditEntry {
  actorType: ActorType;
  actorId?: string | null;
  /** Dotted verb, e.g. "order.approve", "product.price.update". */
  action: string;
  /** Entity type, e.g. "order". */
  entity: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
  ip?: string | null;
  userAgent?: string | null;
}

const REDACTED_KEYS = new Set([
  "password",
  "passwordHash",
  "password_hash",
  "token",
  "tokenHash",
  "token_hash",
  "totpSecret",
  "totp_secret",
  "cardNumber",
  "cvv",
]);

/** Defence in depth: strip secrets even if a caller passes a whole row. */
export function redact(value: unknown): unknown {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(redact);

  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    out[key] = REDACTED_KEYS.has(key) ? "[redacted]" : redact(val);
  }
  return out;
}

export async function writeAudit(db: Db, entry: AuditEntry): Promise<void> {
  await db.insert(auditLogs).values({
    actorType: entry.actorType,
    actorId: entry.actorId ?? null,
    action: entry.action,
    entity: entry.entity,
    entityId: entry.entityId ?? null,
    before: entry.before === undefined ? null : redact(entry.before),
    after: entry.after === undefined ? null : redact(entry.after),
    ip: entry.ip ?? null,
    userAgent: entry.userAgent ?? null,
  });
}
