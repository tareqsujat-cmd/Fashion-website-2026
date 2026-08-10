"use client";

import { useCallback, useEffect, useRef, type RefObject } from "react";
import { FRAGMENT_SRC, VERTEX_SRC } from "@/lib/music/molten.shaders";
import { buildRamp, RAMP_SIZE } from "@/lib/music/palette";
import type { AudioBridge } from "@/lib/music/analyser";

/**
 * The single requestAnimationFrame loop behind the molten field.
 *
 * ── The contract that keeps this cheap ────────────────────────────────────
 * This loop NEVER calls setState. Everything it needs arrives through mutable
 * refs that the component updates outside of render, and everything it produces
 * goes into GL uniforms. React is not involved in a frame of playback. The one
 * exception is deliberate and lives in the component, not here: the whole-second
 * clock label.
 *
 * ── The idle governor ─────────────────────────────────────────────────────
 * A paused player in a background tab must cost nothing, and this is the part
 * most implementations get wrong. Three gates:
 *   · document.hidden          -> the frame loop is cancelled outright
 *   · paused + 6s untouched    -> 30fps
 *   · paused + 20s untouched   -> cancelled, frozen on its last frame
 * `wake()` restores full rate on any hover, focus, or transport action.
 *
 * ── Teardown ──────────────────────────────────────────────────────────────
 * Every listener, the observer, the frame handle, the GL objects and the
 * context itself are released on unmount. WebGL contexts are a capped, shared
 * resource (~16 per page) — leaking one is not a soft failure.
 */

const DPR_CAP = 1.75; // The field is soft; past this nobody can see the difference.
const IDLE_HALF_MS = 6_000;
const IDLE_STOP_MS = 20_000;
const PRESS_DECAY_MS = 500;

export interface MoltenState {
  playing: boolean;
  /** Playback position, seconds — the phantom envelope's clock. */
  time: number;
}

export interface MoltenFieldOptions {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  /** False on the CSS and frozen tiers — the hook then does nothing at all. */
  enabled: boolean;
  /** Target for uOpen: 0 sealed, 1 open. Eased toward, never snapped. */
  openRef: RefObject<number>;
  stateRef: RefObject<MoltenState>;
  /**
   * True while the player is yielding to a modal surface. The loop stops; the
   * GL context does NOT. Rebuilding a context every time a drawer opens is
   * both wasteful and, because a canvas only ever hands out one context, a
   * reliable way to end up with a dead one.
   */
  pausedRef: RefObject<boolean>;
  /** Pointer position in 0..1 surface space, or null when it has left. */
  pointerRef: RefObject<{ x: number; y: number } | null>;
  /** Set to 1 on press; decayed here. */
  pressRef: RefObject<number>;
  bridgeRef: RefObject<AudioBridge | null>;
  /**
   * Called once if a context or program cannot be built at runtime — a
   * blocklisted driver, an exhausted context pool, a GPU process that died.
   * The caller drops to the CSS tier, which is a complete design in its own
   * right, so this path shows a finished player rather than an empty hole.
   */
  onUnavailable?: () => void;
}

function compile(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[molten] shader compile failed:", gl.getShaderInfoLog(shader));
    }
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

/** Returns a `wake()` to call on any interaction that should restore full rate. */
export function useMoltenField(opts: MoltenFieldOptions): () => void {
  const { canvasRef, enabled, openRef, stateRef, pointerRef, pressRef, bridgeRef, pausedRef } =
    opts;

  // Lets `wake()` restart a loop that stopped — whether it stopped because the
  // player went idle, the tab was hidden, or a drawer took the screen.
  const startRef = useRef<(() => void) | null>(null);

  // Held in a ref so a caller passing an inline arrow cannot rebuild the
  // context. Declared before the main effect so it is always current by the
  // time that one runs.
  const unavailableRef = useRef(opts.onUnavailable);
  useEffect(() => {
    unavailableRef.current = opts.onUnavailable;
  });

  // Stable across renders so the effect below never needs them in its deps.
  const wakeAtRef = useRef(0);
  const wake = useCallback(() => {
    wakeAtRef.current = typeof performance !== "undefined" ? performance.now() : 0;
    startRef.current?.();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!enabled || !canvas) return;

    let gl: WebGLRenderingContext | null = null;
    let program: WebGLProgram | null = null;
    let buffer: WebGLBuffer | null = null;
    let texture: WebGLTexture | null = null;
    let frame = 0;
    let disposed = false;

    /* Eased/accumulated values that must survive between frames. */
    let flowTime = 0; // the shader's clock — see the note in tick()
    let open = openRef.current ?? 0;
    let last = performance.now();
    let lastDraw = 0;
    wakeAtRef.current = last;

    let uRes: WebGLUniformLocation | null = null;
    let uTime: WebGLUniformLocation | null = null;
    let uSwell: WebGLUniformLocation | null = null;
    let uAir: WebGLUniformLocation | null = null;
    let uPointer: WebGLUniformLocation | null = null;
    let uPress: WebGLUniformLocation | null = null;
    let uOpen: WebGLUniformLocation | null = null;

    function init(): boolean {
      const el = canvasRef.current;
      if (!el) return false;
      gl = (el.getContext("webgl", {
        alpha: false, // The vessel is opaque; skipping the alpha pass is free speed.
        antialias: false, // Nothing here has an edge to alias.
        depth: false,
        stencil: false,
        premultipliedAlpha: false,
        powerPreference: "low-power", // A 336x72 surface must never spin up a dGPU.
        preserveDrawingBuffer: false,
      }) ?? el.getContext("experimental-webgl")) as WebGLRenderingContext | null;
      if (!gl) return false;

      const vs = compile(gl, gl.VERTEX_SHADER, VERTEX_SRC);
      const fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SRC);
      if (!vs || !fs) return false;

      program = gl.createProgram();
      if (!program) return false;
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      // The shader objects are owned by the program once linked.
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        if (process.env.NODE_ENV !== "production") {
          console.warn("[molten] link failed:", gl.getProgramInfoLog(program));
        }
        return false;
      }
      gl.useProgram(program);

      // One oversized triangle covering the viewport.
      buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const aPos = gl.getAttribLocation(program, "aPos");
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

      // The palette, read from the live theme tokens on this very element.
      texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGB,
        RAMP_SIZE,
        1,
        0,
        gl.RGB,
        gl.UNSIGNED_BYTE,
        buildRamp(el),
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(gl.getUniformLocation(program, "uRamp"), 0);

      uRes = gl.getUniformLocation(program, "uRes");
      uTime = gl.getUniformLocation(program, "uTime");
      uSwell = gl.getUniformLocation(program, "uSwell");
      uAir = gl.getUniformLocation(program, "uAir");
      uPointer = gl.getUniformLocation(program, "uPointer");
      uPress = gl.getUniformLocation(program, "uPress");
      uOpen = gl.getUniformLocation(program, "uOpen");
      return true;
    }

    function resize() {
      const el = canvasRef.current;
      if (!gl || !el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (el.width === w && el.height === h) return;
      el.width = w;
      el.height = h;
      gl.viewport(0, 0, w, h);
      if (uRes) gl.uniform2f(uRes, w, h);
    }

    function draw(now: number, dtMs: number) {
      const el = canvasRef.current;
      if (!gl || !el) return;

      const state = stateRef.current;
      const bridge = bridgeRef.current;
      const signal = bridge
        ? bridge.read(state.playing, state.time, dtMs)
        : { level: 0, swell: 0, air: 0 };

      /* The clock is ACCUMULATED, not scaled. Multiplying an absolute elapsed
         time by a changing speed makes the field jump backwards the moment the
         music gets quieter; integrating the rate instead means speed changes are
         always continuous. At rest the field still creeps — silence should not
         freeze the material, only slow it. */
      const flow = 0.45 + 0.55 * (state.playing ? 1 : 0) + 0.35 * signal.level;
      flowTime += (dtMs / 1000) * flow;

      // Ease toward the open/sealed target rather than snapping — the field's
      // composition changes as slowly as the vessel's geometry does.
      const target = openRef.current ?? 0;
      open += (target - open) * (1 - Math.exp(-dtMs / 220));

      const press = pressRef.current ?? 0;
      if (press > 0) {
        pressRef.current = press * Math.exp(-dtMs / PRESS_DECAY_MS);
        if (pressRef.current < 0.002) pressRef.current = 0;
      }

      const p = pointerRef.current;
      if (uPointer) gl.uniform2f(uPointer, p ? p.x : -9, p ? p.y : -9);
      if (uTime) gl.uniform1f(uTime, flowTime);
      if (uSwell) gl.uniform1f(uSwell, signal.swell);
      if (uAir) gl.uniform1f(uAir, signal.air);
      if (uPress) gl.uniform1f(uPress, press);
      if (uOpen) gl.uniform1f(uOpen, open);

      gl.drawArrays(gl.TRIANGLES, 0, 3);
      lastDraw = now;
    }

    function tick(now: number) {
      if (disposed) return;
      const dtMs = Math.min(now - last, 100); // A tab that was throttled must not lurch.
      last = now;

      // Yielding to a modal surface: the player is invisible, so draw nothing.
      if (pausedRef.current) {
        frame = 0;
        return;
      }

      const playing = stateRef.current.playing;
      const idleFor = now - wakeAtRef.current;

      // Gate three: stop entirely. The last frame stays on screen.
      if (!playing && idleFor > IDLE_STOP_MS) {
        frame = 0;
        return;
      }
      // Gate two: half rate while paused and untouched.
      const minInterval = !playing && idleFor > IDLE_HALF_MS ? 33 : 0;
      if (now - lastDraw >= minInterval) draw(now, dtMs);

      frame = requestAnimationFrame(tick);
    }

    function start() {
      if (disposed || frame || document.hidden) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
    startRef.current = start;

    function stop() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    }

    /* A hidden tab renders nothing. rAF is already throttled there, but
       cancelling outright is the difference between "rare" and "never". */
    const onVisibility = () => {
      if (document.hidden) stop();
      else {
        wake();
        start();
      }
    };

    /* Safari in particular discards contexts on backgrounded tabs. Losing one is
       normal; failing to rebuild it leaves a black rectangle in the corner of a
       luxury storefront. */
    const onLost = (e: Event) => {
      e.preventDefault();
      stop();
    };
    const onRestored = () => {
      if (disposed) return;
      if (init()) {
        resize();
        start();
      }
    };

    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);
    document.addEventListener("visibilitychange", onVisibility);

    if (!init()) {
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      document.removeEventListener("visibilitychange", onVisibility);
      unavailableRef.current?.();
      return;
    }

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    start();

    return () => {
      disposed = true;
      startRef.current = null;
      stop();
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      document.removeEventListener("visibilitychange", onVisibility);
      if (gl) {
        if (buffer) gl.deleteBuffer(buffer);
        if (texture) gl.deleteTexture(texture);
        if (program) gl.deleteProgram(program);
        /* Deliberately NOT loseContext() here, though an earlier version did.
           `getContext` returns the SAME context object for a given canvas
           forever — so deliberately losing it on teardown means the next mount
           gets the lost context back and every shader compile fails with a null
           info log. React StrictMode makes that happen on the first mount in
           development; in production any remount on a surviving canvas does it.
           The context is released when the canvas element is collected, which
           is exactly when this component goes away. */
      }
      gl = null;
      program = null;
      buffer = null;
      texture = null;
    };
    // `enabled` is the only value that may rebuild the context; every other
    // input arrives through refs precisely so it cannot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  return wake;
}
