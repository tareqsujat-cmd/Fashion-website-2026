/**
 * The photoshoot, as data.
 *
 * 18 garments, each shot ~3 ways (front / detail / back). Source PNGs live in
 * D:\Fashion website\pictures and are converted to AVIF+WebP at build time by
 * scripts/media.mjs — 45 MB of PNG becomes 1.7 MB of AVIF, visually identical.
 *
 * ── The shoot has two distinct halves, and they are lit nothing alike ──────
 * Groups 1–9  : menswear, shot on location — graffiti, rooftops, neon. Dark,
 *                environmental, 4:5 (and 1:1 for the night pair). These carry a
 *                full-bleed editorial block on their own.
 * Groups 10–18: womenswear, shot in studio on seamless — yellow, grey, pink,
 *                white. Bright, high-key, tight crops. These want a clean grid;
 *                dropped full-bleed they would blow out the page.
 *
 * Treating both halves the same way is how a lookbook ends up looking like a
 * contact sheet, so the homepage deliberately gives each its own layout.
 *
 * Dimensions are recorded per garment because the sources are NOT uniform
 * (0.63 to 1.05 aspect). Passing real width/height to next/image is what stops
 * the grid shifting as images arrive — CLS is measured, not assumed.
 */

export interface Garment {
  /** Group number = the folder's file prefix (1.1.png, 1.2.png …). */
  id: number;
  name: string;
  /** Shot indices that exist for this garment. Group 14 only has two. */
  shots: number[];
  w: number;
  h: number;
  mood: "street" | "night" | "studio";
}

export const GARMENTS: Garment[] = [
  { id: 1, name: "Shadow Wing Hoodie", shots: [1, 2, 3], w: 890, h: 1095, mood: "street" },
  { id: 2, name: "Chevron Panel Sweat", shots: [1, 2, 3], w: 886, h: 1102, mood: "street" },
  { id: 3, name: "Ember Flame Hoodie", shots: [1, 2, 3], w: 887, h: 1109, mood: "street" },
  { id: 4, name: "Collegiate Half-Zip", shots: [1, 2, 3], w: 898, h: 1113, mood: "street" },
  { id: 5, name: "Crimson Statement Hood", shots: [1, 2, 3], w: 887, h: 1104, mood: "street" },
  { id: 6, name: "Voltage Print Crew", shots: [1, 2, 3], w: 894, h: 1117, mood: "street" },
  { id: 7, name: "Typographic Overshirt", shots: [1, 2, 3], w: 890, h: 1111, mood: "street" },
  { id: 8, name: "Eighty-Seven Hoodie", shots: [1, 2, 3], w: 1108, h: 1107, mood: "night" },
  { id: 9, name: "Midnight Utility Shirt", shots: [1, 2, 3], w: 1173, h: 1114, mood: "night" },
  { id: 10, name: "Pagoda Graphic Tee", shots: [1, 2, 3], w: 876, h: 980, mood: "studio" },
  { id: 11, name: "Flower Land Tee", shots: [1, 2, 3], w: 663, h: 985, mood: "studio" },
  { id: 12, name: "Love Forever Longsleeve", shots: [1, 2, 3], w: 812, h: 983, mood: "studio" },
  { id: 13, name: "Blooming Paradise Tee", shots: [1, 2, 3], w: 676, h: 986, mood: "studio" },
  { id: 14, name: "Paisley Bloom Tee", shots: [1, 2], w: 623, h: 989, mood: "studio" },
  { id: 15, name: "Botanical Sketch Tee", shots: [1, 2, 3], w: 676, h: 986, mood: "studio" },
  { id: 16, name: "Rose Emblem Tee", shots: [1, 2, 3], w: 789, h: 981, mood: "studio" },
  { id: 17, name: "Scarlet Petal Tee", shots: [1, 2, 3], w: 818, h: 982, mood: "studio" },
  { id: 18, name: "Comic Muse Tee", shots: [1, 2, 3], w: 665, h: 986, mood: "studio" },
];

/** Path to one shot. AVIF everywhere; WebP is the fallback in <picture>. */
export function shot(g: Garment, index = 1, ext: "avif" | "webp" = "avif"): string {
  const i = g.shots.includes(index) ? index : g.shots[0]!;
  return `/lookbook/${g.id}.${i}.${ext}`;
}

export const streetwear = GARMENTS.filter((g) => g.mood === "street");
export const nightwear = GARMENTS.filter((g) => g.mood === "night");
export const studio = GARMENTS.filter((g) => g.mood === "studio");
