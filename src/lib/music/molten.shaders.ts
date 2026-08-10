/**
 * The molten field — GLSL ES 1.00 (WebGL 1, for reach).
 *
 * Four decisions separate "molten silk" from "lava", and all four live in this
 * file. If the fluid ever starts looking like a video game, one of these has
 * drifted:
 *
 *   1. DRAPE — the sampling domain is compressed horizontally, so every feature
 *      is 2.2x wider than it is tall. Fabric drapes sideways; magma bubbles
 *      isotropically. This single constant does most of the work.
 *   2. A NARROW specular. The bright quarter of the palette is only reached by
 *      the crests of folds, and the additive glint is a tight Gaussian gated on
 *      slope, so light catches *edges* rather than filling areas.
 *   3. VISCOSITY — the four time rates below are all under 0.11 units/second.
 *      One visible fold roughly every twelve seconds. Resin creeps.
 *   4. INCOMMENSURATE CLOCKS — 0.110 / 0.083 / 0.047 / 0.061 share no common
 *      period, so the superposition never returns to a previous state. There is
 *      no loop to seam, and no pattern to notice. (The site's Atmosphere layer
 *      uses the same trick with prime-numbered CSS durations.)
 *
 * Audio reaches the shader as exactly two scalars — uSwell and uAir — and the
 * amount each may move the picture is capped inside the shader itself (6% of
 * scale, 36% of specular width). The ceiling is deliberate: past roughly 15%
 * deviation the field stops reading as a material responding to a room and
 * starts reading as a visualiser.
 */

export const VERTEX_SRC = /* glsl */ `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  // One oversized triangle rather than a quad: no diagonal seam, and the GPU
  // rasterises a single primitive instead of two.
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

export const FRAGMENT_SRC = /* glsl */ `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2  uRes;      // drawing-buffer size, device pixels
uniform float uTime;     // flow-scaled accumulator, seconds (see useMoltenField)
uniform float uSwell;    // 0..1  low band  -> the inhale
uniform float uAir;      // 0..1  high band -> specular width
uniform vec2  uPointer;  // uv of the pointer, or far off-surface when absent
uniform float uPress;    // 0..1  decaying press impulse
uniform float uOpen;     // 0 = seal, 1 = dock
uniform sampler2D uRamp; // 256x1 palette, built from the live theme tokens

varying vec2 vUv;

const float DRAPE = 2.2;
const float SCALE = 2.2;
const float OCT_SUM = 0.875; // 0.5 + 0.25 + 0.125 — the 3-octave maximum

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

// Three octaves is enough: the domain warp below multiplies apparent detail far
// more cheaply than a fourth octave would buy it.
float fbm(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    s += a * vnoise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return s;
}

void main() {
  float aspect = uRes.x / max(uRes.y, 1.0);
  vec2 uv = vUv;

  // The inhale. Capped at 6% of scale — felt before it is seen.
  uv = 0.5 + (uv - 0.5) * (1.0 - uSwell * 0.06);

  // Sampling space: aspect-corrected, then compressed on x so folds run wide.
  vec2 p = vec2(uv.x * aspect / DRAPE, uv.y) * SCALE;

  // The pointer parts the liquid; a press dents it harder, then decays.
  vec2 d = vec2((uv.x - uPointer.x) * aspect, uv.y - uPointer.y);
  float pull = exp(-dot(d, d) * 5.0) * (0.10 + 0.35 * uPress);
  p += (d / (length(d) + 1e-4)) * pull;

  float t = uTime;

  // Domain warp, twice. Each layer drifts on its own rate.
  vec2 q = vec2(
    fbm(p + vec2(0.0, t * 0.110)),
    fbm(p + vec2(5.2, 1.3) + t * 0.083)
  );
  vec2 r = vec2(
    fbm(p + 1.35 * q + vec2(1.7, 9.2) + t * 0.047),
    fbm(p + 1.35 * q + vec2(8.3, 2.8) + t * 0.061)
  );

  vec2 warped = p + 1.05 * r;
  float v = fbm(warped);

  // One extra sample along a diagonal gives signed steepness for both the
  // refraction offset and the glint gate — cheaper than a true two-tap gradient
  // and visually indistinguishable at this size.
  const float E = 0.035;
  float slope = (fbm(warped + vec2(E, E)) - v) / E;

  // Normalise the octave sum, then expand contrast so folds separate. The
  // distribution stays centred near the middle of the ramp: crests are rare,
  // which is what keeps the bright quarter occasional.
  v = clamp((v / OCT_SUM - 0.5) * 1.55 + 0.5, 0.0, 1.0);
  // Sealed, the jewel sits a touch brighter than the open bar.
  v = clamp(v + (1.0 - uOpen) * 0.06, 0.0, 1.0);

  // Refraction: two ramp taps a hair apart, recombined per channel. Enough
  // separation to suggest thickness, not enough to read as chromatic aberration.
  float refr = clamp(slope * 0.012, -0.05, 0.05);
  vec3 c1 = texture2D(uRamp, vec2(clamp(v + refr, 0.0, 1.0), 0.5)).rgb;
  vec3 c2 = texture2D(uRamp, vec2(clamp(v - refr * 0.6, 0.0, 1.0), 0.5)).rgb;
  vec3 col = vec3(c1.r, mix(c1.g, c2.g, 0.5), c2.b);

  // The glint. A tight Gaussian near the top of the ramp, gated on slope so it
  // only ever appears on the shoulder of a fold. Air widens it by at most 36%.
  float w = 0.050 + 0.018 * uAir;
  float g = (v - 0.82) / w;
  float band = exp(-g * g) * smoothstep(0.0, 1.6, abs(slope));
  col += band * 0.42 * vec3(1.0, 0.93, 0.80);

  // The type shelf. Past the seal well the field settles to 42% so title and
  // artist keep their contrast against it. A legibility rule, not a taste one —
  // see the contrast note in MoltenPlayer.
  col *= mix(1.0, 0.42, smoothstep(0.10, 0.42, uv.x) * uOpen);

  // Glass thickness at the top and bottom edges.
  float vy = abs(uv.y - 0.5) * 2.0;
  col *= 1.0 - 0.22 * pow(vy, 2.5);

  // Ordered-ish dither. An eighth of a level of noise costs nothing and removes
  // the banding a smooth 8-bit ramp would otherwise show across a wide dock.
  col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;

  gl_FragColor = vec4(col, 1.0);
}
`;
