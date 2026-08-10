/**
 * The champagne-bokeh field — the living background the house chose.
 *
 * Soft, out-of-focus warm lights adrift over the dark room, with a fine dust
 * of gold specks catching the light — a jewellery counter, a boutique at
 * night. Additive over whatever sits beneath it (ground, silk, pools), so it
 * never draws its own background: the canvas stays transparent and the lights
 * simply glow over the walnut.
 *
 * Shared by the storefront's Atmosphere and the admin appearance preview, so
 * the two can never drift apart. Positions are normalised 0→1, so a resize
 * needs no rebuild. Per frame it is a handful of radial-gradient blits under
 * `lighter` compositing — cheap, and it halves its population on phones.
 */

export interface Orb {
  x: number;
  y: number;
  /** Radius in CSS pixels. */
  r: number;
  /** Peak alpha at the core. */
  a: number;
  vx: number;
  vy: number;
  /** Warm RGB tri.— champagne or gold. */
  hue: [number, number, number];
}

export interface Speck {
  x: number;
  y: number;
  r: number;
  a: number;
  vx: number;
  vy: number;
  ph: number;
}

export interface BokehField {
  orbs: Orb[];
  specks: Speck[];
  /**
   * One pre-rendered light per hue. Painting an orb is then a single
   * `drawImage` instead of building a fresh gradient every frame — see
   * `makeOrbSprite`. Absent only if the field was built without a DOM.
   */
  sprites?: Map<string, HTMLCanvasElement>;
}

/** The gradient that makes a defocused light read as a ball, not a smear. */
const STOPS: [number, number][] = [
  [0, 1],
  [0.5, 0.92],
  [0.72, 0.55],
  [0.88, 0.18],
  [1, 0],
];

/**
 * Render one light, once, at full brightness into an offscreen canvas.
 *
 * Per-frame `createRadialGradient` was the single most expensive thing on the
 * page: a gradient object plus five interpolated colour strings for every orb,
 * every frame — thousands of allocations a second, and the garbage collector
 * pausing to clean up after them is precisely what a visitor feels as stutter.
 * A sprite is built once and blitted; alpha comes from `globalAlpha`, so the
 * picture is identical while the per-frame allocation is zero.
 *
 * 128px is comfortably above the common orb size; the largest orbs upscale
 * slightly, which is invisible on something already this out of focus.
 */
function makeOrbSprite(hue: [number, number, number]): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const SIZE = 128;
  const c = document.createElement("canvas");
  c.width = SIZE;
  c.height = SIZE;
  const g2 = c.getContext("2d");
  if (!g2) return null;
  const r = SIZE / 2;
  const [hr, hg, hb] = hue;
  const grad = g2.createRadialGradient(r, r, 0, r, r, r);
  for (const [stop, alpha] of STOPS) {
    grad.addColorStop(stop, `rgba(${hr},${hg},${hb},${alpha})`);
  }
  g2.fillStyle = grad;
  g2.fillRect(0, 0, SIZE, SIZE);
  return c;
}

/** How bright and how fast the field is, this frame. */
export interface BokehConfig {
  /** Brightness multiplier (the studio's "Intensity"). */
  intensity: number;
  /** Drift-speed multiplier (the studio's "Motion"). */
  motion: number;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

const CHAMPAGNE: [number, number, number] = [232, 202, 148];
const GOLD: [number, number, number] = [201, 162, 101];

/**
 * Scatter a fresh field. `density` scales the population (1 = the look chosen
 * in the studio); phones carry ~60% of it — the same picture, less to draw.
 */
export function createBokeh(density: number, small: boolean): BokehField {
  const share = small ? 0.6 : 1;
  // Many small-to-mid balls, not a few big ones — that is what reads as bokeh:
  // a scatter of distinct round lights at different depths, some near and large,
  // most small and far.
  const nOrbs = Math.max(8, Math.round(35 * density * share));
  const nSpecks = Math.max(10, Math.round(40 * density * share));

  const orbs: Orb[] = Array.from({ length: nOrbs }, () => {
    // Bias toward small: square the random so most balls are little, a few big.
    // The 0.80 factor is the "ball size" the house tuned to in the studio.
    const t = Math.random() * Math.random();
    return {
      x: Math.random(),
      y: Math.random(),
      r: (14 + t * 92) * 0.8,
      a: rand(0.1, 0.26),
      vx: rand(-0.008, 0.008),
      vy: rand(-0.01, -0.002),
      hue: Math.random() < 0.5 ? CHAMPAGNE : GOLD,
    };
  });

  // Fine glints between the balls — small and bright, a dusting of light.
  const specks: Speck[] = Array.from({ length: nSpecks }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: rand(1, 2.8),
    a: rand(0.2, 0.6),
    vx: rand(-0.01, 0.01),
    vy: rand(-0.02, -0.004),
    ph: Math.random() * 7,
  }));

  // Two hues in play, so two sprites — built once here, reused every frame.
  const sprites = new Map<string, HTMLCanvasElement>();
  for (const hue of [CHAMPAGNE, GOLD]) {
    const sprite = makeOrbSprite(hue);
    if (sprite) sprites.set(hue.join(","), sprite);
  }

  return { orbs, specks, sprites };
}

/**
 * Advance and paint the field for one frame. Clears (never fills) so the room
 * beneath shows through, then adds each light under `lighter` compositing.
 * transform-free — just radial blits — so it stays smooth on modest hardware.
 */
export function drawBokeh(
  ctx: CanvasRenderingContext2D,
  field: BokehField,
  w: number,
  h: number,
  dt: number,
  cfg: BokehConfig,
) {
  const I = cfg.intensity;
  const S = cfg.motion;

  ctx.clearRect(0, 0, w, h);
  ctx.globalCompositeOperation = "lighter";

  for (const o of field.orbs) {
    o.x += o.vx * S * dt;
    o.y += o.vy * S * dt;
    // Big soft lights need a wide margin before they wrap.
    if (o.y < -0.3) o.y = 1.3;
    if (o.x < -0.3) o.x = 1.3;
    if (o.x > 1.3) o.x = -0.3;

    const cx = o.x * w;
    const cy = o.y * h;
    const a = Math.min(1, o.a * I);
    // A BALL, not a glow: the sprite carries the full core and soft edge that
    // make a defocused light read as round. Brightness rides on globalAlpha, so
    // one pre-rendered image serves every orb at every intensity — no gradient,
    // no colour strings, nothing allocated in the loop.
    const sprite = field.sprites?.get(o.hue.join(","));
    if (sprite) {
      ctx.globalAlpha = a;
      ctx.drawImage(sprite, cx - o.r, cy - o.r, o.r * 2, o.r * 2);
    }
  }

  // Specks share one colour; only their alpha varies, so the fill style is set
  // once outside the loop rather than rebuilt per speck per frame.
  ctx.fillStyle = "rgb(255,240,210)";
  for (const s of field.specks) {
    s.x += s.vx * S * dt;
    s.y += s.vy * S * dt;
    s.ph += dt * 2;
    if (s.y < -0.02) s.y = 1.02;
    if (s.x < -0.02) s.x = 1.02;
    if (s.x > 1.02) s.x = -0.02;
    const twinkle = 0.6 + 0.4 * Math.sin(s.ph);
    ctx.globalAlpha = Math.min(1, s.a * twinkle * I);
    ctx.beginPath();
    ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}
