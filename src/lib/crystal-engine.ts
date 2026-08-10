/**
 * The crystal field engine — the drifting facets of the living background.
 *
 * Pure, DOM-only (it bakes sprites into offscreen canvases), and shared by two
 * consumers so they can never fall out of step: the storefront's Atmosphere,
 * and the admin appearance editor's live preview. Everything expensive — the
 * paths, the gradients, and above all the blur — happens once, in bakeFacet;
 * a frame is then one drawImage per form with no allocation.
 *
 * It owns geometry and light, not policy: how present or how fast the field is
 * comes in as a config each frame (see FieldConfig), so a slider can move it
 * without rebuilding a thing.
 */

export type ShapeSetKey = "geo" | "mixed" | "soft";
export type EdgeKey = "wire" | "glass" | "both";

export interface Shape {
  /** Polygon edge count; 0 is a true circle. */
  sides: number;
  /** Vertical stretch — what makes diamonds and ovals out of squares. */
  elong: number;
  /** Corner rounding, as a fraction of edge length. Cut stone, not clip art. */
  soft: number;
}

/** Three vocabularies. Geometric reads as cut crystal; soft as pearls; mixed
    keeps geometry from ever resolving into a lattice. */
export const SHAPE_SETS: Record<ShapeSetKey, Shape[]> = {
  geo: [
    { sides: 3, elong: 1.0, soft: 0.16 }, // triangle
    { sides: 4, elong: 1.0, soft: 0.14 }, // square
    { sides: 4, elong: 1.45, soft: 0.1 }, // diamond
    { sides: 5, elong: 1.0, soft: 0.14 }, // pentagon
    { sides: 6, elong: 0.92, soft: 0.14 }, // hexagon
    { sides: 3, elong: 1.7, soft: 0.08 }, // shard
  ],
  mixed: [
    { sides: 3, elong: 1.0, soft: 0.16 }, // triangle
    { sides: 4, elong: 1.0, soft: 0.14 }, // square
    { sides: 6, elong: 0.92, soft: 0.14 }, // hexagon
    { sides: 0, elong: 1.0, soft: 0 }, // circle
    { sides: 4, elong: 1.45, soft: 0.1 }, // diamond
    { sides: 0, elong: 1.4, soft: 0 }, // oval
  ],
  soft: [
    { sides: 0, elong: 1.0, soft: 0 }, // circle
    { sides: 0, elong: 1.45, soft: 0 }, // oval
    { sides: 0, elong: 1.9, soft: 0 }, // capsule
    { sides: 9, elong: 1.1, soft: 0.45 }, // blob
    { sides: 8, elong: 0.85, soft: 0.45 }, // blob
    { sides: 0, elong: 1.3, soft: 0 }, // droplet
  ],
};

export interface Layer {
  n: number;
  size: [number, number];
  blur: number;
  alpha: [number, number];
  vy: [number, number];
  spin: [number, number];
}

/** Three depths. Far is larger, pre-blurred and slow; near is smallest,
    crisp-edged and quickest. That difference is the whole illusion of volume. */
export const LAYERS: Layer[] = [
  { n: 7, size: [34, 62], blur: 6, alpha: [0.26, 0.44], vy: [-3, -8], spin: [-0.16, 0.16] },
  { n: 11, size: [19, 33], blur: 2, alpha: [0.4, 0.62], vy: [-6, -14], spin: [-0.3, 0.3] },
  { n: 13, size: [9, 17], blur: 0, alpha: [0.55, 0.9], vy: [-11, -24], spin: [-0.5, 0.5] },
];

export interface Sprite {
  canvas: HTMLCanvasElement;
  /** CSS-pixel dimensions; the bitmap itself is cut at dpr. */
  w: number;
  h: number;
}

export interface Form {
  li: number;
  sp: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  rot: number;
  vrot: number;
  ph: number;
  pw: number;
  sc: number;
}

export interface Field {
  sprites: Sprite[][];
  forms: Form[];
}

/** How present and how fast the field is, this frame. */
export interface FieldConfig {
  visibility: number;
  scale: number;
  drift: number;
  spin: number;
}

/** Deterministic PRNG, so a given facet is always cut the same way. */
function mulberry(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A point `d` along p→q, never past the midpoint (so corners cannot cross). */
function lerpPt(p: [number, number], q: [number, number], d: number): [number, number] {
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  const len = Math.hypot(dx, dy) || 1;
  const t = Math.min(d, len / 2) / len;
  return [p[0] + dx * t, p[1] + dy * t];
}

/** Trace one facet: a rounded polygon, or a circle when sides is 0. */
function shapePath(
  c: CanvasRenderingContext2D,
  R: number,
  shape: Shape,
  jitter: number,
  rnd: () => number,
) {
  if (shape.sides === 0) {
    c.beginPath();
    c.arc(0, 0, R, 0, Math.PI * 2);
    c.closePath();
    return;
  }
  const pts: [number, number][] = [];
  for (let i = 0; i < shape.sides; i++) {
    const a = (i / shape.sides) * Math.PI * 2 - Math.PI / 2;
    const rr = R * (1 - jitter / 2 + rnd() * jitter);
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  const edge = 2 * R * Math.sin(Math.PI / shape.sides);
  const r = edge * shape.soft;
  c.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const p1 = pts[i]!;
    const p0 = pts[(i - 1 + pts.length) % pts.length]!;
    const p2 = pts[(i + 1) % pts.length]!;
    const a = lerpPt(p1, p0, r);
    const b = lerpPt(p1, p2, r);
    if (i === 0) c.moveTo(a[0], a[1]);
    else c.lineTo(a[0], a[1]);
    if (r > 0.4) c.quadraticCurveTo(p1[0], p1[1], b[0], b[1]);
    else {
      c.lineTo(p1[0], p1[1]);
      c.lineTo(b[0], b[1]);
    }
  }
  c.closePath();
}

/**
 * Cut one facet, ONCE. Everything expensive lives here; the loop that draws
 * the result does none of it. `ctx.filter` in a frame loop costs more than
 * every other draw combined — baked into a bitmap it costs nothing.
 */
function bakeFacet(
  size: number,
  blur: number,
  seed: number,
  shape: Shape,
  edge: EdgeKey,
  dpr: number,
): Sprite {
  const pad = blur * 2 + 8;
  const cssW = size + pad * 2;
  const cssH = size * Math.max(1, shape.elong) + pad * 2;

  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(cssW * dpr);
  canvas.height = Math.ceil(cssH * dpr);
  const c = canvas.getContext("2d");
  if (!c) return { canvas, w: cssW, h: cssH };

  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.translate(cssW / 2, cssH / 2);
  c.scale(1, shape.elong);
  c.rotate(mulberry(seed)() * Math.PI * 2);
  if (blur > 0) c.filter = `blur(${blur}px)`;

  const R = size / 2;
  // Facets stay true; only the round forms are allowed to wander.
  const jitter = shape.sides === 0 ? 0 : 0.06;

  // Filled glass body — a faint interior, present only for the glass edges.
  if (edge === "glass" || edge === "both") {
    const g = c.createRadialGradient(-R * 0.25, -R * 0.28, R * 0.03, 0, 0, R * 1.05);
    g.addColorStop(0, "rgba(255,250,240,0.16)");
    g.addColorStop(0.45, "rgba(226,196,142,0.075)");
    g.addColorStop(0.88, "rgba(242,232,214,0.045)");
    g.addColorStop(1, "rgba(242,232,214,0.010)");
    shapePath(c, R, shape, jitter, mulberry(seed));
    c.fillStyle = g;
    c.fill();
  }

  // The lit edge: brightest where the light would catch it, falling to gold.
  if (edge === "wire" || edge === "both") {
    const lg = c.createLinearGradient(-R, -R, R, R);
    lg.addColorStop(0, "rgba(255,250,240,0.85)");
    lg.addColorStop(0.42, "rgba(226,196,142,0.42)");
    lg.addColorStop(1, "rgba(201,162,101,0.16)");
    shapePath(c, R, shape, jitter, mulberry(seed));
    c.lineWidth = Math.max(0.9, R * 0.075);
    c.lineJoin = "round";
    c.strokeStyle = lg;
    c.stroke();
  }

  // One specular touch, additive — the glint off a cut corner.
  c.globalCompositeOperation = "lighter";
  const hg = c.createRadialGradient(-R * 0.32, -R * 0.34, 0, -R * 0.32, -R * 0.34, R * 0.42);
  hg.addColorStop(0, "rgba(255,252,244,0.30)");
  hg.addColorStop(1, "rgba(255,252,244,0)");
  c.beginPath();
  c.arc(-R * 0.32, -R * 0.34, R * 0.42, 0, Math.PI * 2);
  c.fillStyle = hg;
  c.fill();

  return { canvas, w: cssW, h: cssH };
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/**
 * Cut every facet the field will ever need and scatter the first generation.
 * Six shapes × three depths = 18 bitmaps; the frame loop never allocates
 * again. Phones carry roughly half the field — same picture, less to draw.
 */
export function createField(
  setKey: ShapeSetKey,
  edge: EdgeKey,
  density: number,
  small: boolean,
  dpr: number,
): Field {
  const shapes = SHAPE_SETS[setKey];
  const sprites: Sprite[][] = LAYERS.map((L, li) =>
    shapes.map((shape, k) => {
      const t = k / (shapes.length - 1);
      const size = L.size[0] + (L.size[1] - L.size[0]) * t;
      return bakeFacet(size, L.blur, li * 131 + k * 37 + 11, shape, edge, dpr);
    }),
  );

  const share = small ? 0.55 : 1;
  const forms: Form[] = [];
  LAYERS.forEach((L, li) => {
    const n = Math.round(L.n * density * share);
    for (let i = 0; i < n; i++) {
      forms.push({
        li,
        sp: Math.floor(Math.random() * shapes.length),
        x: Math.random(),
        y: Math.random(),
        vx: rand(-3.5, 3.5),
        vy: rand(L.vy[0], L.vy[1]),
        a: rand(L.alpha[0], L.alpha[1]),
        rot: Math.random() * Math.PI * 2,
        vrot: rand(L.spin[0], L.spin[1]),
        ph: Math.random() * Math.PI * 2,
        pw: rand(0.15, 0.38),
        sc: rand(0.85, 1.15),
      });
    }
  });

  return { sprites, forms };
}

/**
 * Advance and paint the field for one frame. Steps each form, wraps it with a
 * generous margin (a facet is wider than a dust mote and must clear the glass
 * before it returns), breathes it, and blits its sprite. Transform + globalAlpha
 * only — the compositor does the rest. The caller owns clearRect.
 */
export function drawField(
  ctx: CanvasRenderingContext2D,
  field: Field,
  w: number,
  h: number,
  dt: number,
  cfg: FieldConfig,
) {
  for (const f of field.forms) {
    f.x += (f.vx * cfg.drift * dt) / w;
    f.y += (f.vy * cfg.drift * dt) / h;
    f.rot += f.vrot * cfg.spin * dt;
    f.ph += f.pw * dt;

    const edge = 0.15;
    if (f.y < -edge) f.y = 1 + edge;
    if (f.x < -edge) f.x = 1 + edge;
    if (f.x > 1 + edge) f.x = -edge;

    const sprite = field.sprites[f.li]?.[f.sp];
    if (!sprite) continue;

    const breath = 1 + Math.sin(f.ph) * 0.05;
    const sw = sprite.w * f.sc * cfg.scale * breath;
    const sh = sprite.h * f.sc * cfg.scale * breath;

    ctx.save();
    ctx.globalAlpha = Math.min(1, f.a * cfg.visibility);
    ctx.translate(f.x * w, f.y * h);
    ctx.rotate(f.rot);
    ctx.drawImage(sprite.canvas, -sw / 2, -sh / 2, sw, sh);
    ctx.restore();
  }
}
