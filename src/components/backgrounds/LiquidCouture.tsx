"use client";

import { useEffect, useRef, useState } from "react";

/**
 * LiquidCouture — the homepage-only signature background.
 *
 * An original, dark "liquid-glass" atmosphere: slow domain-warped veils of
 * liquid metal emerge from deep graphite-black, lit with diffuse + specular +
 * Fresnel-rim shading so they read as soft reflective, glassy surfaces. A
 * drifting champagne key-light and a muted-rose ambient glow give warmth; navy
 * settles into the shadows. Two depth layers with weighted mouse + scroll
 * parallax provide dimensionality. The palette (black · graphite · navy ·
 * champagne · gold · silver · pearl · rose) keeps foreground text fully legible
 * — highlights are biased to the right so the left-column hero copy stays dark.
 *
 * Rendering is a single fullscreen-triangle WebGL fragment shader (NOT three.js
 * — zero dependencies, one draw call). Performance: ~0.6× internal resolution,
 * one rAF loop, automatic quality down-scaling on slow hardware, pauses on a
 * hidden tab, a single static frame under prefers-reduced-motion, full teardown
 * on unmount, and a CSS gradient fallback if WebGL is unavailable.
 *
 * ── Tweak knobs live at the top of the fragment shader ──
 */

const VERT = `attribute vec2 aPos; void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uMouse;   // eased, -1..1
uniform float uScroll; // 0..~2 (viewport-heights scrolled)

// ── Tweak knobs ──
const float EXPOSURE = 1.02;   // overall brightness
const float FLOW     = 0.05;   // morph speed of the liquid
const float SHEEN    = 0.85;   // strength of the glossy specular highlight
const float GLOSS    = 46.0;   // specular tightness (higher = sharper glints)
const float ZOOM     = 1.55;   // scale of the forms (higher = larger veils)

// ── Palette (linear-ish, matches the house design tokens) ──
const vec3 BASE      = vec3(0.020, 0.023, 0.027); // near-black noir
const vec3 GRAPHITE  = vec3(0.075, 0.085, 0.098);
const vec3 NAVY      = vec3(0.043, 0.071, 0.125);
const vec3 GOLD      = vec3(0.660, 0.545, 0.320);
const vec3 CHAMPAGNE = vec3(0.900, 0.815, 0.630);
const vec3 SILVER    = vec3(0.800, 0.830, 0.870);
const vec3 PEARL     = vec3(0.960, 0.940, 0.900);
const vec3 ROSE      = vec3(0.820, 0.660, 0.630);

float hash(vec2 p){
  p = fract(p * vec2(123.34, 345.45));
  p += dot(p, p + 34.345);
  return fract(p.x * p.y);
}
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
// Low-octave fBM → big, soft, satin forms.
float fbm(vec2 p){
  float v = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  v += a * noise(p); p = m * p; a *= 0.5;
  v += a * noise(p); p = m * p; a *= 0.5;
  v += a * noise(p); p = m * p; a *= 0.5;
  v += a * noise(p);
  return v;
}
// Domain-warped height field — the surface of the liquid.
float height(vec2 p, float t){
  vec2 w = vec2(fbm(p + vec2(0.0, t * 0.6)), fbm(p + vec2(5.2, -t * 0.5)));
  return fbm(p * 1.25 + w * 0.9 + t * 0.15);
}

void main(){
  vec2 uv = gl_FragCoord.xy / uRes.xy;
  float aspect = uRes.x / uRes.y;
  float t = uTime * FLOW;

  // Weighted parallax (mouse eased on CPU) + gentle scroll drift.
  vec2 par = uMouse * vec2(0.06, 0.04) + vec2(0.0, uScroll * 0.05);

  // Centered sampling space normalised to the SHORTER viewport side, so the
  // liquid forms keep a consistent real size at any aspect ratio (identical on
  // desktop; portrait phones no longer collapse to a near-flat window).
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y) * ZOOM;

  // ── FAR layer — dim, navy-cool, slower, little parallax (adds depth) ──
  // A *continuous* term (hF term below) keeps even the darkest troughs faintly
  // textured, so smooth vignette/key-light radials never band into rings.
  float hF = height(p * 0.72 + par * 0.35 + 11.0, t * 0.8);
  vec3 farTint = mix(NAVY, GRAPHITE, 0.5);
  vec3 colF = BASE + farTint * (hF * 0.4 + smoothstep(0.3, 0.95, hF) * 0.5);

  // ── NEAR layer — the liquid-metal surface with full glassy lighting ──
  vec2 pn = p + par;
  float e = 0.010;   // finer normal sampling → crisper relief at high-DPI
  float h  = height(pn, t);
  float hx = height(pn + vec2(e, 0.0), t);
  float hy = height(pn + vec2(0.0, e), t);
  // Pseudo-normal from the height gradient (z scaled → surface relief).
  vec3 N = normalize(vec3((h - hx) / e, (h - hy) / e, 1.6));

  // Light drifts with the cursor so the surface "reacts" to the viewer.
  vec3 L = normalize(vec3(0.45 + uMouse.x * 0.25, 0.62 - uMouse.y * 0.2, 0.85));
  vec3 V = vec3(0.0, 0.0, 1.0);
  vec3 Hh = normalize(L + V);
  float diff = clamp(dot(N, L), 0.0, 1.0);
  float ndh = clamp(dot(N, Hh), 0.0, 1.0);
  float spec = pow(ndh, GLOSS);          // broad satin sheen
  float glint = pow(ndh, GLOSS * 3.2);   // tight liquid-metal glint (reads at high-DPI)
  float fres = pow(1.0 - clamp(N.z, 0.0, 1.0), 3.0); // glass rim on steep edges

  // Metallic colour ramp — gold catching light, brightening to champagne/pearl.
  float lum = h * 0.55 + diff * 0.55;
  vec3 metal = mix(GRAPHITE, GOLD, smoothstep(0.14, 0.44, lum));
  metal = mix(metal, CHAMPAGNE, smoothstep(0.45, 0.72, lum));
  metal = mix(metal, PEARL, smoothstep(0.76, 0.99, lum));

  // Liquid forms emerge from the deep base.
  float surf = smoothstep(0.14, 0.9, h);
  vec3 colN = mix(BASE, metal, surf);
  colN += spec * CHAMPAGNE * SHEEN;      // glossy specular sheen
  colN += glint * PEARL * 0.45;          // tight glint highlight
  // Fresnel-driven studio reflection (dark floor → champagne sky) for a glassy rim.
  vec3 Rr = reflect(-V, N);
  vec3 env = mix(mix(NAVY, GRAPHITE, 0.6), CHAMPAGNE, clamp(0.5 + Rr.y * 0.9, 0.0, 1.0));
  colN += env * fres * 0.20 * surf;      // reflective glass edge

  // Composite near over far by the near surface's presence.
  vec3 col = mix(colF, colN, surf * 0.96);

  // ── Ambient colour zones — subtle rose warmth / navy cool across the frame ──
  float zone = fbm(p * 0.35 - t * 0.4);
  col += ROSE * smoothstep(0.55, 0.95, zone) * 0.05;
  col = mix(col, col * vec3(0.9, 0.94, 1.06), smoothstep(0.5, 0.08, zone) * 0.5);

  // ── Drifting champagne key-light (soft bloom centre), biased to the right so
  //    left-column hero copy stays dark and legible ──
  vec2 kl = vec2(0.72 + uMouse.x * 0.08 + sin(uTime * 0.05) * 0.04, 0.44);
  float kd = distance(vec2(uv.x * aspect, uv.y), vec2(kl.x * aspect, kl.y));
  col += CHAMPAGNE * exp(-kd * 2.1) * 0.16;
  // Secondary muted-rose glow, lower area.
  vec2 rl = vec2(0.24 - uMouse.x * 0.05, 0.2);
  float rd = distance(vec2(uv.x * aspect, uv.y), vec2(rl.x * aspect, rl.y));
  col += ROSE * exp(-rd * 2.7) * 0.06;

  // ── Post: exposure, vignette, edge darkening for chrome readability, grain ──
  col *= EXPOSURE;
  float vig = smoothstep(1.45, 0.3, length((uv - 0.5) * vec2(1.02, 1.05)));
  col *= mix(0.78, 1.0, vig);
  col *= mix(0.8, 1.0, smoothstep(0.0, 0.32, uv.y));   // darker at the very bottom
  col *= mix(1.0, 0.9, smoothstep(0.75, 1.0, uv.y));   // slight top settle under nav
  col += (hash(gl_FragCoord.xy + t) - 0.5) * 0.022;    // dither (kills banding)

  gl_FragColor = vec4(col, 1.0);
}`;

export default function LiquidCouture() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [armed, setArmed] = useState(false);

  // Stay completely idle while the fullscreen intro overlay covers the viewport.
  //
  // The intro is opaque, so nothing here is visible — yet a full-screen fragment
  // shader running at device resolution competes with the intro video for the
  // GPU (and, where WebGL falls back to software, the main thread), which is
  // exactly what made the film stutter. CinematicIntro fires `tc-intro-done` the
  // moment the visitor enters; if the intro was already seen this session it
  // never mounts, so we start immediately.
  useEffect(() => {
    let seen = false;
    try {
      seen = !!sessionStorage.getItem("tc-intro-seen");
    } catch {
      /* storage blocked — treat as "intro will run" */
    }
    if (seen) {
      // External state sync (sessionStorage), not derived render state.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setArmed(true);
      return;
    }
    const onDone = () => setArmed(true);
    window.addEventListener("tc-intro-done", onDone, { once: true });
    // Defensive: never leave the backdrop permanently unrendered if the event
    // is somehow missed.
    const t = window.setTimeout(onDone, 15000);
    return () => {
      window.removeEventListener("tc-intro-done", onDone);
      clearTimeout(t);
    };
  }, []);

  useEffect(() => {
    if (!armed) return;
    const canvas = ref.current;
    if (!canvas) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
    });
    if (!gl) return; // CSS gradient fallback remains

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.warn("[LiquidCouture] shader error:", gl.getShaderInfoLog(sh));
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return;
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.warn("[LiquidCouture] link error:", gl.getProgramInfoLog(prog));
      return;
    }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(prog, "uRes");
    const uTime = gl.getUniformLocation(prog, "uTime");
    const uMouse = gl.getUniformLocation(prog, "uMouse");
    const uScroll = gl.getUniformLocation(prog, "uScroll");

    // Render at device-pixel resolution (DPR-aware, capped) so the background is
    // crisp on retina / high-DPI / 4K instead of upscaled-soft. `quality` is a
    // fraction of *device* pixels; the FPS-based downscaler below trims it on
    // weaker GPUs, and MAX_DIM guards against 4K/ultra-wide blow-ups.
    const DPR_CAP = 2;
    const MAX_DIM = 2560;
    let W = 0, H = 0;
    let quality = window.innerWidth < 768 ? 0.85 : 0.95;
    const QUALITY_FLOOR = 0.45;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
      let w = window.innerWidth * dpr * quality;
      let h = window.innerHeight * dpr * quality;
      const longest = Math.max(w, h);
      if (longest > MAX_DIM) {
        const s = MAX_DIM / longest;
        w *= s;
        h *= s;
      }
      W = Math.max(1, Math.round(w));
      H = Math.max(1, Math.round(h));
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
        gl.viewport(0, 0, W, H);
      }
    };
    resize();

    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    const onMove = (e: PointerEvent) => {
      mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("resize", resize);

    let raf = 0;
    const start = performance.now();
    let frames = 0, acc = 0, lastT = start;
    const render = (now: number) => {
      resize();
      acc += now - lastT;
      lastT = now;
      frames++;
      if (frames >= 50) {
        const fps = (frames * 1000) / Math.max(1, acc);
        if (fps < 48 && quality > QUALITY_FLOOR) {
          quality = Math.max(QUALITY_FLOOR, quality - 0.1);
          resize();
        }
        frames = 0;
        acc = 0;
      }
      mouse.x += (mouse.tx - mouse.x) * 0.04;
      mouse.y += (mouse.ty - mouse.y) * 0.04;
      const scroll = Math.min(2, window.scrollY / Math.max(1, window.innerHeight));
      gl.uniform2f(uRes, W, H);
      gl.uniform1f(uTime, (now - start) / 1000);
      gl.uniform2f(uMouse, mouse.x, mouse.y);
      gl.uniform1f(uScroll, scroll);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      raf = requestAnimationFrame(render);
    };

    const startLoop = () => {
      if (!raf) {
        lastT = performance.now();
        frames = 0;
        acc = 0;
        raf = requestAnimationFrame(render);
      }
    };
    const stopLoop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };
    const onVis = () => (document.hidden ? stopLoop() : startLoop());
    const onLost = (e: Event) => {
      e.preventDefault();
      stopLoop();
    };

    if (reduced) {
      gl.uniform2f(uRes, W, H);
      gl.uniform1f(uTime, 12.0);
      gl.uniform2f(uMouse, 0, 0);
      gl.uniform1f(uScroll, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else {
      document.addEventListener("visibilitychange", onVis);
      canvas.addEventListener("webglcontextlost", onLost);
      startLoop();
    }

    return () => {
      stopLoop();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVis);
      canvas.removeEventListener("webglcontextlost", onLost);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [armed]);

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 h-full w-full"
      // CSS base = fallback if WebGL is unavailable (graphite → black with a
      // faint champagne warmth top-right).
      style={{
        background:
          "radial-gradient(120% 90% at 72% 30%, #14161b 0%, #0a0b0d 45%, #060708 100%)",
      }}
    >
      <canvas ref={ref} className="h-full w-full" />
    </div>
  );
}
