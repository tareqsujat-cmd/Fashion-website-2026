"use client";

import { useEffect, useRef, useState } from "react";
import {
  useHasFinePointer,
  useMediaQuery,
  usePrefersReducedMotion,
} from "@/hooks/useMediaQuery";
import { onAmbienceScene, type AmbienceScene } from "@/lib/ambience";

/**
 * Per-scene lighting: each room of the house re-weights the light pools.
 * Values are opacity multipliers applied over 2.5s — the room re-lights
 * like evening settling, never like a switch.
 */
const SCENE_LIGHT: Record<AmbienceScene, { a: number; b: number; c: number; glint: number }> = {
  boutique: { a: 1, b: 1, c: 1, glint: 1 },
  /* The atelier used to dim itself behind a bright linen wall; the light
     rooms were retired (one walnut theme throughout), so it now reads as
     working light — softer shadow, full glint. */
  atelier: { a: 0.9, b: 0.75, c: 1, glint: 1 },
  gallery: { a: 0.85, b: 0.65, c: 1, glint: 1 },
  night: { a: 0.35, b: 1, c: 0.5, glint: 0.35 },
};

/**
 * The living background: warm architectural light moving across walnut.
 *
 * Five composited layers, deepest first:
 *   1. the ground — a still espresso-to-walnut wash (the material itself)
 *   2. pool A — champagne sunlight, drifting on a 97s clock
 *   3. pool B — a mahogany shadow-pool answering on 127s
 *   4. pool C — low honey bounce-light turning on 151s
 *   5. the glint — a soft ivory sun spot that swells on a 73s tide and
 *      leans a few pixels toward the hand
 * plus a crystal field (canvas) and two warmth veils driven by scroll: the
 * top of a page sits in morning champagne, the foot settles into espresso.
 *
 * The crystal field replaced the old dust motes, which were 0.8–2.6px circles
 * at ≤0.26 alpha and read as nothing at all. It is now edge-lit facets —
 * triangles, squares, hexagons, diamonds and two round forms — on three
 * parallax depths. Each is a bitmap cut once at mount, so a frame costs one
 * drawImage per form and no allocation; see bakeFacet.
 *
 * The clocks are prime so the layers' superposition never visibly repeats —
 * no start, no end, no direction. Everything animates transform/opacity
 * only; the single rAF loop below drives dust, the mouse lean and the
 * scroll veils together, and stops entirely when the tab hides.
 *
 * Reduced motion ⇒ CSS animations freeze (global rule), the loop never
 * starts, and the sky becomes a still, well-composed painting.
 */

/* ── The crystal field ──────────────────────────────────────────────────
   Facets of cut glass turning slowly through the room, at particle scale.
   These five dials were chosen against a live preview; they are the whole
   tuning surface, so the look can be re-pitched without touching the loop. */
const CRYSTAL = {
  /** Alpha multiplier — how present the field is. */
  visibility: 2.3,
  /** Count multiplier. */
  density: 0.95,
  /** Size multiplier. Below ~0.5 the geometry stops reading and the field
      collapses back into plain dust. */
  scale: 0.65,
  /** Drift-speed multiplier. */
  drift: 1.35,
  /** Rotation multiplier. */
  spin: 1.5,
} as const;

interface Shape {
  /** Polygon edge count; 0 is a true circle. */
  sides: number;
  /** Vertical stretch — what makes diamonds and ovals out of squares. */
  elong: number;
  /** Corner rounding, as a fraction of edge length. Cut stone, not clip art. */
  soft: number;
}

/** The mixed vocabulary: geometry that reads as cut crystal, with two round
    forms among it so the field never resolves into a lattice. */
const SHAPES: Shape[] = [
  { sides: 3, elong: 1.0, soft: 0.16 }, // triangle
  { sides: 4, elong: 1.0, soft: 0.14 }, // square
  { sides: 6, elong: 0.92, soft: 0.14 }, // hexagon
  { sides: 0, elong: 1.0, soft: 0 }, // circle
  { sides: 4, elong: 1.45, soft: 0.1 }, // diamond
  { sides: 0, elong: 1.4, soft: 0 }, // oval
];

interface Layer {
  n: number;
  size: [number, number];
  blur: number;
  alpha: [number, number];
  vy: [number, number];
  spin: [number, number];
}

/** Three depths. Far is larger, pre-blurred and slow; near is smallest,
    crisp-edged and quickest. That difference is the whole illusion of volume. */
const LAYERS: Layer[] = [
  { n: 7, size: [34, 62], blur: 6, alpha: [0.26, 0.44], vy: [-3, -8], spin: [-0.16, 0.16] },
  { n: 11, size: [19, 33], blur: 2, alpha: [0.4, 0.62], vy: [-6, -14], spin: [-0.3, 0.3] },
  { n: 13, size: [9, 17], blur: 0, alpha: [0.55, 0.9], vy: [-11, -24], spin: [-0.5, 0.5] },
];

interface Form {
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

/** A baked facet. `w`/`h` are CSS pixels; the bitmap itself is cut at dpr. */
interface Sprite {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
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
 * Cut one facet, ONCE, at mount.
 *
 * Everything expensive lives in here: the path, the gradients, and above all
 * the blur. `ctx.filter` in a frame loop costs more than every other draw
 * combined — baked into a bitmap it costs nothing, and the loop is left with
 * a single drawImage per form.
 */
function bakeFacet(
  size: number,
  blur: number,
  seed: number,
  shape: Shape,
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

  // The lit edge: brightest where the light would catch it, falling to gold.
  const lg = c.createLinearGradient(-R, -R, R, R);
  lg.addColorStop(0, "rgba(255,250,240,0.85)");
  lg.addColorStop(0.42, "rgba(226,196,142,0.42)");
  lg.addColorStop(1, "rgba(201,162,101,0.16)");
  shapePath(c, R, shape, jitter, mulberry(seed));
  c.lineWidth = Math.max(0.9, R * 0.075);
  c.lineJoin = "round";
  c.strokeStyle = lg;
  c.stroke();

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

export default function Atmosphere() {
  const reduced = usePrefersReducedMotion();
  const small = useMediaQuery("(max-width: 768px)");
  const fine = useHasFinePointer();
  const [scene, setScene] = useState<AmbienceScene>("boutique");
  useEffect(() => onAmbienceScene(setScene), []);
  const light = SCENE_LIGHT[scene];
  const relight = "opacity 2500ms var(--ease-luxe)";
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const leanRef = useRef<HTMLDivElement>(null);
  const veilHiRef = useRef<HTMLDivElement>(null);
  const veilLoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reduced) return;

    const canvas = canvasRef.current;
    const lean = leanRef.current;
    const veilHi = veilHiRef.current;
    const veilLo = veilLoRef.current;
    if (!canvas || !lean || !veilHi || !veilLo) return;

    const deviceMemory = (navigator as { deviceMemory?: number }).deviceMemory;
    const lowPower = deviceMemory !== undefined && deviceMemory < 2;

    const ctx = lowPower ? null : canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0;
    let h = 0;
    let sprites: Sprite[][] = [];
    let forms: Form[] = [];

    /* Every facet the field will ever need, cut once. Six shapes × three
       depths = 18 bitmaps, and the frame loop never allocates again. */
    const cut = () => {
      sprites = LAYERS.map((L, li) =>
        SHAPES.map((shape, k) => {
          const t = k / (SHAPES.length - 1);
          const size = L.size[0] + (L.size[1] - L.size[0]) * t;
          return bakeFacet(size, L.blur, li * 131 + k * 37 + 11, shape, dpr);
        }),
      );
    };

    const rand = (a: number, b: number) => a + Math.random() * (b - a);

    const seed = () => {
      // Phones carry roughly half the field: same picture, less to draw.
      const share = small ? 0.55 : 1;
      forms = [];
      LAYERS.forEach((L, li) => {
        const n = Math.round(L.n * CRYSTAL.density * share);
        for (let i = 0; i < n; i++) {
          forms.push({
            li,
            sp: Math.floor(Math.random() * SHAPES.length),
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
    };

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      if (ctx) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };
    resize();
    if (ctx) {
      cut();
      seed();
    }

    /* Mouse lean: the glint drifts a few pixels toward the hand. Target is
       set by pointermove; the loop eases toward it so slowly (τ ≈ 1.2s)
       that the response is felt, never seen. */
    let mxT = 0;
    let myT = 0;
    let mx = 0;
    let my = 0;
    const onPointer = (e: PointerEvent) => {
      mxT = (e.clientX / w - 0.5) * 26;
      myT = (e.clientY / h - 0.5) * 18;
    };
    if (fine) window.addEventListener("pointermove", onPointer, { passive: true });

    /* Scroll warmth: 0 at the top of any page (morning light), 1 at the
       foot (evening espresso). Same slow easing as the lean. */
    let warmT = 0;
    let warm = 0;

    let raf = 0;
    let last = performance.now();
    let running = true;

    const tick = (now: number) => {
      if (!running) return;
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;

      // Ease everything on the same lazy clock (frame-rate independent).
      const k = 1 - Math.exp(-dt * 0.8);
      mx += (mxT - mx) * k;
      my += (myT - my) * k;

      const span = document.documentElement.scrollHeight - h;
      warmT = span > 0 ? Math.min(1, Math.max(0, window.scrollY / span)) : 0;
      warm += (warmT - warm) * k;

      lean.style.transform = `translate3d(${mx.toFixed(2)}px, ${my.toFixed(2)}px, 0)`;
      veilHi.style.opacity = (0.85 * Math.max(0, 1 - warm * 2.2)).toFixed(3);
      veilLo.style.opacity = (0.6 * Math.max(0, warm * 1.6 - 0.35)).toFixed(3);

      if (ctx) {
        ctx.clearRect(0, 0, w, h);
        for (const f of forms) {
          f.x += (f.vx * CRYSTAL.drift * dt) / w;
          f.y += (f.vy * CRYSTAL.drift * dt) / h;
          f.rot += f.vrot * CRYSTAL.spin * dt;
          f.ph += f.pw * dt;

          // Wrap with a generous margin: a facet is wider than a mote, and
          // must be fully clear of the glass before it reappears.
          const edge = 0.15;
          if (f.y < -edge) f.y = 1 + edge;
          if (f.x < -edge) f.x = 1 + edge;
          if (f.x > 1 + edge) f.x = -edge;

          const sprite = sprites[f.li]?.[f.sp];
          if (!sprite) continue;

          // Breathing: a slow swell, so the field reads as alive rather than
          // as a texture being translated across the screen.
          const breath = 1 + Math.sin(f.ph) * 0.05;
          const sw = sprite.w * f.sc * CRYSTAL.scale * breath;
          const sh = sprite.h * f.sc * CRYSTAL.scale * breath;

          ctx.save();
          ctx.globalAlpha = Math.min(1, f.a * CRYSTAL.visibility);
          ctx.translate(f.x * w, f.y * h);
          ctx.rotate(f.rot);
          ctx.drawImage(sprite.canvas, -sw / 2, -sh / 2, sw, sh);
          ctx.restore();
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const onVisibility = () => {
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(raf);
      } else if (!running) {
        running = true;
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };
    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(resize, 150);
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("resize", onResize);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.clearTimeout(resizeTimer);
      if (fine) window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", onResize);
    };
  }, [reduced, small, fine]);

  return (
    <>
      <div aria-hidden className="fixed inset-0 -z-10 overflow-hidden">
      {/* 1 · The ground: the material the light falls on. Still. */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(168deg, #241810 0%, #1B120A 48%, #150D07 78%, #120B06 100%)",
        }}
      />

      {/* 2 · Pool A: champagne sunlight from the upper left, 61s */}
      <div
        className="atmo-pool-a absolute -inset-[22%]"
        style={{
          opacity: light.a,
          transition: relight,
          background:
            "radial-gradient(46% 40% at 27% 20%, rgba(201, 162, 101, 0.26), rgba(178, 128, 68, 0.09) 55%, transparent 74%)",
        }}
      />

      {/* 3 · Pool B: a mahogany shadow answering from the lower right, 83s */}
      <div
        className="atmo-pool-b absolute -inset-[22%]"
        style={{
          opacity: light.b,
          transition: relight,
          background:
            "radial-gradient(52% 44% at 74% 80%, rgba(92, 54, 28, 0.6), rgba(46, 26, 13, 0.24) 58%, transparent 76%)",
        }}
      />

      {/* 4 · Pool C: low honey bounce-light crossing the middle, 103s */}
      <div
        className="atmo-pool-c absolute -inset-[24%]"
        style={{
          opacity: light.c,
          transition: relight,
          background:
            "radial-gradient(58% 34% at 55% 52%, rgba(172, 118, 58, 0.16), rgba(140, 96, 48, 0.06) 55%, transparent 76%)",
        }}
      />

      {/* 5 · The glint: an ivory sun spot on a 47s tide; the wrapper leans
             toward the hand (JS), the inner layer swells (CSS). Scene light
             sits on its own wrapper so it never fights either of those. */}
      <div style={{ opacity: light.glint, transition: relight }} className="absolute inset-0">
        <div ref={leanRef} className="absolute inset-0 will-change-transform">
          <div
            className="atmo-glint absolute -inset-[10%]"
            style={{
              background:
                "radial-gradient(28% 24% at 38% 30%, rgba(242, 232, 214, 0.12), transparent 72%)",
            }}
          />
        </div>
      </div>

      {/* Warmth veils, scroll-driven: morning at the top of a page… */}
      <div
        ref={veilHiRef}
        className="absolute inset-0"
        style={{
          opacity: 0.85,
          background:
            "radial-gradient(75% 50% at 50% 0%, rgba(226, 196, 142, 0.1), transparent 65%)",
        }}
      />
      {/* …settling into deep espresso at the foot. */}
      <div
        ref={veilLoRef}
        className="absolute inset-0"
        style={{
          opacity: 0,
          background:
            "linear-gradient(180deg, transparent 30%, rgba(18, 11, 6, 0.55) 100%)",
        }}
      />

      </div>

      {/* The field sits BEHIND the page, with the light pools (-z-10), and
          paints over them because it comes later in the DOM at the same
          depth. It was once at z-90, in FRONT of everything: harmless while
          the particles were 2px of near-invisible dust, but the facets that
          replaced them are an order of magnitude more present, and bright
          edges crossing a garment photograph is a merchandising cost, not a
          styling one. The atmosphere is the room; the clothes hang in front
          of it. pointer-events: none, always. */}
      {!reduced && (
        <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
          <canvas ref={canvasRef} className="absolute inset-0" />
        </div>
      )}
    </>
  );
}
