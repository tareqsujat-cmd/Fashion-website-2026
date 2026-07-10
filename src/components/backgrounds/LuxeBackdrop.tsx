"use client";

import { useEffect, useRef } from "react";

/**
 * LuxeBackdrop — the homepage-only dynamic background: a soft, dreamy sea of
 * pink-lavender clouds drifting at golden hour.
 *
 * A single full-screen WebGL fragment shader (NOT three.js — one fullscreen
 * triangle, zero dependencies) renders large, low-frequency, domain-warped cloud
 * forms with wide soft edges and heavy haze, so the result reads as soft and
 * photographic rather than noisy. Multiple layers drift at different speeds with
 * weighted cursor + scroll parallax.
 *
 * Performance: rendered at ~0.6× resolution, one rAF loop, automatic quality
 * scaling on slow hardware, pauses on hidden tab, static frame under
 * prefers-reduced-motion, full teardown on route change. CSS gradient fallback
 * if WebGL is unavailable.
 *
 * ── Tweak knobs (top of the shader) ── EXPOSURE · SUN_I · SOFT · drift speeds.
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
uniform vec2 uMouse;
uniform float uScroll;

// ── Tweak knobs ──
const float EXPOSURE = 1.00;   // overall brightness
const float SUN_I    = 0.24;   // soft glow behind the clouds
const float SOFT     = 0.46;   // cloud-edge softness (bigger = softer/dreamier)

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
// Low-octave fBM → big, soft forms (not high-frequency noise).
float fbm(vec2 p){
  float v = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  v += a * noise(p); p = m * p; a *= 0.5;
  v += a * noise(p); p = m * p; a *= 0.5;
  v += a * noise(p); p = m * p; a *= 0.5;
  v += a * noise(p);
  return v;
}
// One soft, domain-warped cloud field.
float clouds(vec2 uv, float t, float sc, vec2 flow){
  vec2 q = uv * sc + flow * t;
  vec2 w = vec2(noise(q * 0.4 + t * 0.02), noise(q * 0.4 + 9.0 - t * 0.015));
  return fbm(q * 0.9 + w * 0.85);
}

void main(){
  vec2 uv = gl_FragCoord.xy / uRes.xy;
  float aspect = uRes.x / uRes.y;
  float t = uTime;

  // Weighted, eased parallax (mouse eased on CPU) + gentle scroll.
  vec2 par = uMouse * vec2(0.05, 0.03) + vec2(0.0, uScroll * 0.06);

  // Pink → lavender sky wash (matches the dreamy reference).
  vec3 skyLo = vec3(0.98, 0.86, 0.84);   // peach-pink, low
  vec3 skyMid = vec3(0.91, 0.74, 0.81);  // pink
  vec3 skyHi = vec3(0.66, 0.60, 0.82);   // lavender / mauve, top
  vec3 sky = mix(skyLo, skyMid, smoothstep(0.0, 0.5, uv.y));
  sky = mix(sky, skyHi, smoothstep(0.45, 1.05, uv.y));

  // Soft warm glow behind the clouds (a hidden low sun).
  vec2 sun = vec2(0.60 - par.x * 0.4, 0.74);
  float sd = distance(vec2(uv.x * aspect, uv.y), vec2(sun.x * aspect, sun.y));
  sky += vec3(1.0, 0.88, 0.88) * exp(-sd * 2.2) * SUN_I;

  vec3 col = sky;
  vec2 base = vec2((uv.x - 0.5) * aspect, uv.y);

  // Cloud tints — soft white-pink lit, mauve in shadow.
  vec3 cLight = vec3(0.99, 0.95, 0.96);
  vec3 cMid = vec3(0.95, 0.80, 0.85);
  vec3 cShad = vec3(0.72, 0.63, 0.79);

  // Clouds gather toward the lower frame (like the reference's cloud sea).
  float low = smoothstep(0.98, 0.12, uv.y);

  // FAR layer — hazier, slower, less parallax.
  float dF = clouds(base + vec2(0.4, 0.0) + par * 0.3, t, 2.1, vec2(0.008, 0.0));
  float densF = smoothstep(0.5 - SOFT * 0.5, 0.5 + SOFT * 0.5, dF) * low;
  vec3 cF = mix(sky, mix(cMid, cLight, smoothstep(0.5, 0.95, dF)), 0.62);
  col = mix(col, cF, densF * 0.7);

  // NEAR layer — big soft forms, rim-lit toward the sun.
  float dN = clouds(base + par * 0.85, t, 1.25, vec2(0.014, -0.004));
  float densN = smoothstep(0.46 - SOFT * 0.5, 0.46 + SOFT * 0.5, dN) * low;
  vec3 cN = mix(cShad, mix(cMid, cLight, smoothstep(0.55, 0.98, dN)), densN);
  cN += vec3(1.0, 0.92, 0.92) * smoothstep(0.72, 1.0, dN) * 0.12;
  col = mix(col, cN, densN);

  // Global haze for that soft, diffused, photographic feel.
  col = mix(col, sky, 0.07);

  // Exposure + a light legibility veil (kept gentle — pink reads with light text).
  col *= EXPOSURE;
  float vig = smoothstep(1.5, 0.6, length((uv - 0.5) * vec2(1.0, 1.05)));
  col *= mix(0.90, 1.0, vig);
  col = mix(col, col * 0.82, smoothstep(0.34, 0.0, uv.y));

  col += (hash(gl_FragCoord.xy + t) - 0.5) * 0.012;
  gl_FragColor = vec4(col, 1.0);
}`;

export default function LuxeBackdrop() {
  const ref = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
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
        console.warn("[LuxeBackdrop] shader error:", gl.getShaderInfoLog(sh));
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
      console.warn("[LuxeBackdrop] link error:", gl.getProgramInfoLog(prog));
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

    let W = 0, H = 0;
    let quality = window.innerWidth < 768 ? 0.52 : 0.64;
    const QUALITY_FLOOR = 0.34;
    const resize = () => {
      W = Math.max(1, Math.round(window.innerWidth * quality));
      H = Math.max(1, Math.round(window.innerHeight * quality));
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

    // ── Tonal journey ──────────────────────────────────────────────────────
    // The pink golden-hour clouds own the hero, then gently dissolve to reveal
    // the noir AtmosphereBackground mounted behind, so the editorial/commerce
    // sections read on dark (as designed) with full contrast. Opacity is driven
    // directly by scroll (smooth under Lenis) rather than an autoplaying
    // animation, so it's honoured under prefers-reduced-motion too.
    let curOp = 1;
    const applyFade = () => {
      const vh = window.innerHeight;
      const start = vh * 0.35; // full pink through most of the hero
      const end = vh * 1.05; // fully noir ~one viewport down
      curOp = Math.max(0, Math.min(1, 1 - (window.scrollY - start) / (end - start)));
      if (wrapRef.current) wrapRef.current.style.opacity = String(curOp);
      return curOp;
    };
    applyFade();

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
      mouse.x += (mouse.tx - mouse.x) * 0.045;
      mouse.y += (mouse.ty - mouse.y) * 0.045;
      // Skip the (expensive) shader draw once the clouds have faded into noir —
      // the loop stays alive so it resumes instantly when scrolling back up.
      if (applyFade() > 0.015) {
        const scroll = Math.min(2, window.scrollY / Math.max(1, window.innerHeight));
        gl.uniform2f(uRes, W, H);
        gl.uniform1f(uTime, (now - start) / 1000);
        gl.uniform2f(uMouse, mouse.x, mouse.y);
        gl.uniform1f(uScroll, scroll);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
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
      // Static frame + scroll-linked fade only (no rAF loop).
      gl.uniform2f(uRes, W, H);
      gl.uniform1f(uTime, 8.0);
      gl.uniform2f(uMouse, 0, 0);
      gl.uniform1f(uScroll, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      window.addEventListener("scroll", applyFade, { passive: true });
    } else {
      document.addEventListener("visibilitychange", onVis);
      canvas.addEventListener("webglcontextlost", onLost);
      startLoop();
    }

    return () => {
      stopLoop();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", applyFade);
      document.removeEventListener("visibilitychange", onVis);
      canvas.removeEventListener("webglcontextlost", onLost);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 h-full w-full will-change-[opacity]"
      // CSS base = fallback if WebGL is unavailable (pink-lavender wash).
      style={{
        background: "linear-gradient(180deg, #a99bd0 0%, #d9b9d0 34%, #f0cdcf 54%, #e7bcc9 74%, #b39dc0 100%)",
      }}
    >
      <canvas ref={ref} className="h-full w-full" />
    </div>
  );
}
