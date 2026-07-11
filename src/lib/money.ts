/**
 * Money.
 *
 * Every amount in the database is an INTEGER in minor units (poisha; 1 BDT =
 * 100 poisha). Never a float — `0.1 + 0.2 !== 0.3` stops being a curiosity and
 * starts being a reconciliation failure when it is someone's money.
 *
 * These helpers are the only place minor units are turned into something a
 * human reads, so the conversion cannot drift between screens.
 */

export const MINOR_UNITS_PER_TAKA = 100;

/** 1_070_000 → "৳10,700" */
export function formatBdt(minor: number, opts: { decimals?: boolean } = {}): string {
  const taka = minor / MINOR_UNITS_PER_TAKA;
  return `৳${taka.toLocaleString("en-BD", {
    minimumFractionDigits: opts.decimals ? 2 : 0,
    maximumFractionDigits: opts.decimals ? 2 : 0,
  })}`;
}

/** 1_070_000 → "10,700" (no symbol; for inputs and tables) */
export function bdtAmount(minor: number): string {
  return (minor / MINOR_UNITS_PER_TAKA).toLocaleString("en-BD", {
    maximumFractionDigits: 0,
  });
}

/** "10700" → 1_070_000. Rounds, so a stray decimal cannot create sub-poisha dust. */
export function takaToMinor(taka: number): number {
  return Math.round(taka * MINOR_UNITS_PER_TAKA);
}
