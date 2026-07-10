import { hash, verify } from "@node-rs/argon2";

/**
 * Password hashing — argon2id.
 *
 * Parameters follow the OWASP Password Storage Cheat Sheet recommendation
 * (m=19456 KiB, t=2, p=1). argon2id is chosen over bcrypt because it is
 * memory-hard: a GPU/ASIC attacker cannot trade silicon for time as cheaply.
 *
 * The parameters are embedded in the encoded hash string
 * (`$argon2id$v=19$m=19456,t=2,p=1$…`), so they can be raised later and old
 * hashes still verify. `needsRehash` detects those stragglers on next login.
 */
/**
 * `algorithm` is deliberately omitted: @node-rs/argon2 already defaults to
 * argon2id, and importing its `Algorithm` const enum is incompatible with
 * `verbatimModuleSyntax`. The test asserting every hash starts with
 * `$argon2id$` is what guarantees this stays true, rather than a comment.
 */
const OPTIONS = {
  memoryCost: 19_456, // KiB
  timeCost: 2,
  parallelism: 1,
} as const;

export async function hashPassword(plain: string): Promise<string> {
  if (plain.length < 12) {
    // Enforced here as well as at the zod boundary: this function must never be
    // the reason a weak password reaches the database.
    throw new Error("Password must be at least 12 characters");
  }
  return hash(plain, OPTIONS);
}

/**
 * Always returns a boolean; a malformed stored hash is a failed verification,
 * not a thrown exception that could leak account state through timing or a 500.
 */
export async function verifyPassword(
  storedHash: string,
  plain: string,
): Promise<boolean> {
  try {
    return await verify(storedHash, plain);
  } catch {
    return false;
  }
}

/** True when the stored hash was produced with weaker parameters than current. */
export function needsRehash(storedHash: string): boolean {
  return !storedHash.startsWith(
    `$argon2id$v=19$m=${OPTIONS.memoryCost},t=${OPTIONS.timeCost},p=${OPTIONS.parallelism}$`,
  );
}
