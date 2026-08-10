import type { CSSProperties } from "react";
import type { EdgeKey, ShapeSetKey } from "./crystal-engine";

/**
 * The house theme — one serialisable object describing how the whole store
 * looks, editable from the admin appearance panel and read by the storefront
 * layout. It is pure data with no framework or server imports, so both the
 * client editor and the server DAL can share it.
 *
 * Two halves: a curated PALETTE (a preset, plus an optional bounded accent),
 * and the CRYSTAL field's own dials. The palette re-skins every token utility
 * through CSS custom properties; the crystal config drives the canvas. Colour
 * is deliberately bounded to vetted presets — an unbounded token editor lets
 * an admin make the whole store unreadable for every customer.
 */

export interface CrystalConfig {
  visibility: number;
  density: number;
  scale: number;
  drift: number;
  spin: number;
  shapeSet: ShapeSetKey;
  edge: EdgeKey;
}

export interface ThemeConfig {
  /** Which palette preset is active. */
  presetKey: string;
  /** A bounded accent override (hex), or null to keep the preset's own gold. */
  accent: string | null;
  /** The living-background dials. */
  crystal: CrystalConfig;
  /** Light-pool intensity, 0 (dark room) → up. */
  poolIntensity: number;
}

/* ── Palette presets ────────────────────────────────────────────────────────
   Each preset overrides only the tokens that carry a theme's identity — the
   dark surfaces, the dividers, the scrim and the accent. The warm-ivory TEXT
   ramp is deliberately left untouched: it is legible on every ground here, so
   holding it constant is what guarantees the store can never be published into
   an unreadable state. Values are the exact Tailwind `@theme` custom-property
   names, so injecting them re-skins every colour utility at once. */

export interface Preset {
  key: string;
  name: string;
  blurb: string;
  /** CSS custom-property overrides, keyed by their `--color-*` name. */
  tokens: Record<string, string>;
  /** [ground, surface, accent] — the three chips shown in the picker. */
  swatch: [string, string, string];
}

export const PRESETS: Preset[] = [
  {
    key: "walnut",
    name: "Walnut",
    blurb: "The house default — warm walnut, mahogany and brushed gold.",
    swatch: ["#1B120A", "#2E1F13", "#C9A265"],
    tokens: {
      "--color-noir": "#1B120A",
      "--color-navy-deep": "#120B06",
      "--color-ink": "#241810",
      "--color-charcoal": "#2E1F13",
      "--color-navy": "#201509",
      "--color-slate": "#4E3A26",
      "--color-scrim": "#0A0502",
      "--color-gold": "#C9A265",
      "--color-gold-soft": "#E2C48E",
      "--color-gold-deep": "#97753F",
    },
  },
  {
    key: "noir",
    name: "Noir",
    blurb: "Cool near-black and platinum — a midnight, monochrome house.",
    swatch: ["#0F1113", "#1E2126", "#C7CCD4"],
    tokens: {
      "--color-noir": "#0F1113",
      "--color-navy-deep": "#08090B",
      "--color-ink": "#16181C",
      "--color-charcoal": "#1E2126",
      "--color-navy": "#121418",
      "--color-slate": "#3A3F48",
      "--color-scrim": "#030405",
      "--color-gold": "#C7CCD4",
      "--color-gold-soft": "#E4E7EC",
      "--color-gold-deep": "#8C929B",
    },
  },
  {
    key: "champagne",
    name: "Champagne",
    blurb: "A warmer, lighter room — toasted oak and pale gold.",
    swatch: ["#241812", "#3B2A19", "#D8B87A"],
    tokens: {
      "--color-noir": "#241812",
      "--color-navy-deep": "#180F08",
      "--color-ink": "#2F2114",
      "--color-charcoal": "#3B2A19",
      "--color-navy": "#2A1D11",
      "--color-slate": "#5C4630",
      "--color-scrim": "#100A05",
      "--color-gold": "#D8B87A",
      "--color-gold-soft": "#F0D9A6",
      "--color-gold-deep": "#A5824C",
    },
  },
  {
    key: "rose",
    name: "Rose Atelier",
    blurb: "Mauve-brown and rose gold — a quiet, romantic salon.",
    swatch: ["#1E1417", "#34232A", "#C98F8A"],
    tokens: {
      "--color-noir": "#1E1417",
      "--color-navy-deep": "#140C0F",
      "--color-ink": "#281A1F",
      "--color-charcoal": "#34232A",
      "--color-navy": "#241820",
      "--color-slate": "#55404A",
      "--color-scrim": "#0C0608",
      "--color-gold": "#C98F8A",
      "--color-gold-soft": "#E6B8B2",
      "--color-gold-deep": "#97635E",
    },
  },
  {
    key: "emerald",
    name: "Emerald Salon",
    blurb: "Deep green-black and warm gold — a jewel-box interior.",
    swatch: ["#0E1512", "#1C2822", "#C9A265"],
    tokens: {
      "--color-noir": "#0E1512",
      "--color-navy-deep": "#070C0A",
      "--color-ink": "#141D18",
      "--color-charcoal": "#1C2822",
      "--color-navy": "#101A15",
      "--color-slate": "#35483E",
      "--color-scrim": "#030605",
      "--color-gold": "#C9A265",
      "--color-gold-soft": "#E2C48E",
      "--color-gold-deep": "#97753F",
    },
  },
];

export function getPreset(key: string): Preset {
  return PRESETS.find((p) => p.key === key) ?? PRESETS[0]!;
}

/* ── Crystal limits ─────────────────────────────────────────────────────────
   The editor's sliders live between these, and the server clamps to them too.
   The ceilings exist so an admin cannot publish a field dense or large enough
   to drop frames on a mid-range phone; the density floor keeps it from being
   published into nothing by accident. */
export const CRYSTAL_LIMITS = {
  visibility: [0.2, 3] as const,
  density: [0.2, 1.6] as const,
  scale: [0.3, 2] as const,
  drift: [0.2, 2.5] as const,
  spin: [0, 2.5] as const,
  poolIntensity: [0, 1.6] as const,
};

export const DEFAULT_THEME: ThemeConfig = {
  presetKey: "walnut",
  accent: null,
  // The champagne-bokeh field the house tuned in the studio: brightness 1.05 →
  // visibility, motion 1.40 → drift, 34 balls → density 1. (scale/spin/shapeSet/
  // edge are the retired crystal's dials; the bokeh has no geometry, so they
  // idle — kept only so old saved themes still validate.)
  crystal: {
    visibility: 1.05,
    density: 1,
    scale: 1,
    drift: 1.4,
    spin: 1,
    shapeSet: "mixed",
    edge: "wire",
  },
  poolIntensity: 1,
};

/* ── Colour helpers ─────────────────────────────────────────────────────────*/

export function isHexColor(s: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(s);
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}
function hexToRgb(h: string): [number, number, number] {
  const s = h.replace("#", "");
  return [
    parseInt(s.slice(0, 2), 16),
    parseInt(s.slice(2, 4), 16),
    parseInt(s.slice(4, 6), 16),
  ];
}
function rgbToHex(r: number, g: number, b: number): string {
  return (
    "#" +
    [r, g, b].map((x) => clampByte(x).toString(16).padStart(2, "0")).join("")
  );
}
function mix(hex: string, target: string, t: number): string {
  const [r, g, b] = hexToRgb(hex);
  const [tr, tg, tb] = hexToRgb(target);
  return rgbToHex(r + (tr - r) * t, g + (tg - g) * t, b + (tb - b) * t);
}

/** A soft (lighter) and deep (darker) partner for a chosen accent, so the
    accent behaves like the gold ramp it replaces. */
export function accentRamp(hex: string): { base: string; soft: string; deep: string } {
  return { base: hex, soft: mix(hex, "#ffffff", 0.28), deep: mix(hex, "#000000", 0.3) };
}

/* ── Validation ─────────────────────────────────────────────────────────────
   The server never trusts a posted theme; this coerces any shape into a safe
   one, falling back to the default field by field. */

function clamp(n: unknown, [lo, hi]: readonly [number, number], fallback: number): number {
  return typeof n === "number" && Number.isFinite(n)
    ? Math.max(lo, Math.min(hi, n))
    : fallback;
}

export function sanitizeTheme(input: unknown): ThemeConfig {
  const t = (input ?? {}) as Partial<ThemeConfig>;
  const c = (t.crystal ?? {}) as Partial<CrystalConfig>;
  const d = DEFAULT_THEME;

  const presetKey = PRESETS.some((p) => p.key === t.presetKey)
    ? (t.presetKey as string)
    : d.presetKey;

  const accent =
    typeof t.accent === "string" && isHexColor(t.accent) ? t.accent : null;

  const shapeSet: ShapeSetKey =
    c.shapeSet === "geo" || c.shapeSet === "mixed" || c.shapeSet === "soft"
      ? c.shapeSet
      : d.crystal.shapeSet;

  const edge: EdgeKey =
    c.edge === "wire" || c.edge === "glass" || c.edge === "both"
      ? c.edge
      : d.crystal.edge;

  return {
    presetKey,
    accent,
    poolIntensity: clamp(t.poolIntensity, CRYSTAL_LIMITS.poolIntensity, d.poolIntensity),
    crystal: {
      visibility: clamp(c.visibility, CRYSTAL_LIMITS.visibility, d.crystal.visibility),
      density: clamp(c.density, CRYSTAL_LIMITS.density, d.crystal.density),
      scale: clamp(c.scale, CRYSTAL_LIMITS.scale, d.crystal.scale),
      drift: clamp(c.drift, CRYSTAL_LIMITS.drift, d.crystal.drift),
      spin: clamp(c.spin, CRYSTAL_LIMITS.spin, d.crystal.spin),
      shapeSet,
      edge,
    },
  };
}

/**
 * Resolve a theme into the CSS custom properties the storefront injects on
 * <body>. Overriding these re-skins every token utility at once; `--atmo-pool`
 * is read by the Atmosphere light pools to scale their opacity.
 */
export function themeToCssVars(theme: ThemeConfig): CSSProperties {
  const preset = getPreset(theme.presetKey);
  const vars: Record<string, string> = { ...preset.tokens };

  if (theme.accent && isHexColor(theme.accent)) {
    const ramp = accentRamp(theme.accent);
    vars["--color-gold"] = ramp.base;
    vars["--color-gold-soft"] = ramp.soft;
    vars["--color-gold-deep"] = ramp.deep;
  }

  vars["--atmo-pool"] = String(theme.poolIntensity);
  return vars as CSSProperties;
}
