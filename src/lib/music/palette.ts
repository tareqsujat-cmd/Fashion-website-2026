/**
 * The molten palette — built at runtime from the house's own design tokens.
 *
 * This is the reason the liquid always belongs to the room it is standing in.
 * Rather than hard-coding colours into the shader, we read the live values of
 * `--color-ink`, `--color-walnut`, `--color-gold-deep`… off the DOM and bake
 * them into a 256x1 lookup texture. An administrator switching palette preset
 * (or setting a bounded accent) in /admin/appearance re-skins the fluid on the
 * next mount, with no shader change and no deploy.
 *
 * ── Why the ramp is weighted this way ──────────────────────────────────────
 * A four-octave fBm has a bell-shaped distribution centred near 0.5, so most
 * pixels land in the middle of the ramp and only the crests of folds reach the
 * top. Putting walnut and bronze across the middle and squeezing champagne and
 * ivory into the last quarter is what makes this read as light catching *silk*
 * — a mostly-deep field with occasional glints — instead of a glowing blob.
 * Widen the bright end and it becomes lava. That is the whole difference.
 */

export const RAMP_SIZE = 256;

/** A ramp stop: a position in 0..1 and the design token that colours it. */
interface Stop {
  at: number;
  token: string;
  /** Used verbatim when the token cannot be read (SSR, or a stripped theme). */
  fallback: string;
}

/**
 * Deep fold → crest. The first four stops carry three-quarters of the ramp;
 * everything above `sand` is the specular quarter.
 */
const STOPS: Stop[] = [
  { at: 0.0, token: "--color-ink", fallback: "#241810" },
  { at: 0.3, token: "--color-walnut", fallback: "#3C2817" },
  { at: 0.55, token: "--color-gold-deep", fallback: "#97753F" },
  { at: 0.74, token: "--color-sand", fallback: "#DECDAF" },
  { at: 0.86, token: "--color-gold-soft", fallback: "#E2C48E" },
  { at: 0.94, token: "--color-champagne", fallback: "#F2E8D6" },
  { at: 1.0, token: "--color-ivory", fallback: "#FBF6EB" },
];

type RGB = [number, number, number];

/**
 * Parse `#rgb`, `#rrggbb` or `#rrggbbaa` (alpha ignored — the field is opaque).
 *
 * Hex is the only form we need to handle: every palette token in this codebase
 * is authored as hex, both in the `@theme` block and in every preset in
 * lib/theme.ts, and the admin accent is validated as hex before it is stored.
 * Anything else returns null and the caller falls back to the stop's own value,
 * so an unexpected format degrades to the house palette rather than to black.
 */
export function parseHex(input: string): RGB | null {
  const hex = input.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]+$/.test(hex)) return null;
  if (hex.length === 3) {
    const [r, g, b] = hex;
    return [parseInt(r + r, 16), parseInt(g + g, 16), parseInt(b + b, 16)];
  }
  if (hex.length === 6 || hex.length === 8) {
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
    ];
  }
  return null;
}

/* Blending happens in linear light. Interpolating walnut → champagne straight
   in sRGB drags the midpoint through a dead khaki; in linear light it stays a
   warm bronze, which is what the material actually does. 2.2 is a close enough
   approximation of the sRGB transfer curve for a 256-entry lookup. */
const toLinear = (c: number) => Math.pow(c / 255, 2.2);
const toSrgb = (c: number) => Math.round(Math.pow(Math.max(0, Math.min(1, c)), 1 / 2.2) * 255);

/** Read a design token off an element, falling back when it is absent or unparseable. */
function readToken(el: Element | null, token: string, fallback: string): RGB {
  const fb = parseHex(fallback) ?? [0, 0, 0];
  if (!el || typeof window === "undefined") return fb;
  const raw = getComputedStyle(el).getPropertyValue(token);
  return (raw && parseHex(raw)) || fb;
}

/**
 * Build the 256x1 RGB ramp as a flat Uint8Array, ready to upload as a texture.
 *
 * `el` should be a node inside <body> so it inherits the theme's injected
 * custom properties; pass null (or run on the server) to get the house default.
 */
export function buildRamp(el: Element | null): Uint8Array {
  const colors = STOPS.map((s) => readToken(el, s.token, s.fallback).map(toLinear) as RGB);
  const out = new Uint8Array(RAMP_SIZE * 3);

  let seg = 0;
  for (let i = 0; i < RAMP_SIZE; i++) {
    const t = i / (RAMP_SIZE - 1);
    // Advance to the segment containing t. Monotonic, so this is O(n) overall.
    while (seg < STOPS.length - 2 && t > STOPS[seg + 1].at) seg++;

    const a = STOPS[seg];
    const b = STOPS[seg + 1];
    const span = b.at - a.at;
    const f = span > 0 ? Math.max(0, Math.min(1, (t - a.at) / span)) : 0;

    const ca = colors[seg];
    const cb = colors[seg + 1];
    out[i * 3] = toSrgb(ca[0] + (cb[0] - ca[0]) * f);
    out[i * 3 + 1] = toSrgb(ca[1] + (cb[1] - ca[1]) * f);
    out[i * 3 + 2] = toSrgb(ca[2] + (cb[2] - ca[2]) * f);
  }
  return out;
}
