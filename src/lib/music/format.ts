/**
 * Time formatting for the player — the visible clock and the spoken one.
 *
 * These are separate on purpose. `formatTime` is typographic ("1:24"); a screen
 * reader saying "one colon twenty-four" is not a time. `spokenTime` is what the
 * range input's `aria-valuetext` carries, so the seek rail announces something a
 * person would actually say out loud.
 */

/** "1:24" · "12:05" · "1:02:33". Non-finite input reads as "0:00", never "NaN:aN". */
export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** "1 minute 24 seconds" — for assistive technology, not for the eye. */
export function spokenTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0 seconds";
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const parts: string[] = [];
  if (h) parts.push(`${h} hour${h === 1 ? "" : "s"}`);
  if (m) parts.push(`${m} minute${m === 1 ? "" : "s"}`);
  // Keep seconds when they are the only unit, so "0 seconds" is still sayable.
  if (s || parts.length === 0) parts.push(`${s} second${s === 1 ? "" : "s"}`);
  return parts.join(" ");
}

/** The seek rail's `aria-valuetext`: "1 minute 24 seconds of 3 minutes 40 seconds". */
export function seekValueText(current: number, duration: number): string {
  if (!Number.isFinite(duration) || duration <= 0) return spokenTime(current);
  return `${spokenTime(current)} of ${spokenTime(duration)}`;
}

/** The volume rail's `aria-valuetext`. Muted is a state, not a number. */
export function volumeValueText(volume: number, muted: boolean): string {
  if (muted || volume <= 0) return "Muted";
  return `Volume ${Math.round(volume * 100)} percent`;
}
