/**
 * What the liquid listens to.
 *
 * The field takes exactly three smoothed scalars and nothing else — never a bin
 * array, never a per-band bar. `level` sets flow speed, `swell` drives the
 * inhale, `air` widens the glint. Everything is envelope-followed with a slow
 * release so a snare cannot make the surface twitch.
 *
 * ── Two sources, one shape ────────────────────────────────────────────────
 * REAL: an AnalyserNode, when the audio is same-origin (or explicitly opted
 * into CORS). Web Audio can only read samples it is allowed to read.
 *
 * PHANTOM: a musically-plausible envelope synthesised from playback time, used
 * whenever the real one is unavailable — cross-origin audio, the generative
 * synth track (which owns its own graph), or a browser without Web Audio. At
 * the +-15% deviation this design permits, the two are indistinguishable to the
 * eye, and the phantom can never fail, taint, or silence anything.
 *
 * We deliberately do NOT route cross-origin audio through the graph.
 * `createMediaElementSource` reroutes an element's output into the graph
 * permanently, and a source the context cannot read is a needless way to put a
 * customer's music at risk for a decorative benefit we can fake perfectly.
 */

export interface FieldSignal {
  /** Overall loudness, 0..1 — drives flow speed. */
  level: number;
  /** Low band, 0..1 — drives the inhale. */
  swell: number;
  /** High band, 0..1 — drives specular width. */
  air: number;
}

export const SILENCE: FieldSignal = { level: 0, swell: 0, air: 0 };

/**
 * One-pole envelope follower. Rises on `attack`, falls on `release`, both in
 * milliseconds, and is frame-rate independent because the coefficient is
 * derived from the real elapsed time rather than assumed to be 16.7ms.
 *
 * Release is much longer than attack on purpose: the surface should lean into a
 * phrase and settle out of it slowly, the way heavy fabric does.
 */
export function follow(
  prev: number,
  target: number,
  attackMs: number,
  releaseMs: number,
  dtMs: number,
): number {
  const tau = target > prev ? attackMs : releaseMs;
  if (tau <= 0) return target;
  // 1 - e^(-dt/tau): the fraction of the remaining distance to close this frame.
  const k = 1 - Math.exp(-Math.max(0, dtMs) / tau);
  return prev + (target - prev) * k;
}

/** True when Web Audio is allowed to read this element's samples. */
export function isAnalysable(el: HTMLAudioElement): boolean {
  const src = el.currentSrc || el.src;
  if (!src) return false;
  // Opted into CORS explicitly (set only for hosts we know send the header).
  if (el.crossOrigin === "anonymous" || el.crossOrigin === "use-credentials") return true;
  try {
    return new URL(src, window.location.href).origin === window.location.origin;
  } catch {
    return false;
  }
}

/* An element may be given to `createMediaElementSource` exactly once per
   context; a second call throws and, worse, can leave the element detached from
   the speakers. The graph is therefore cached per element for the page's life. */
const GRAPHS = new WeakMap<
  HTMLAudioElement,
  { ctx: AudioContext; analyser: AnalyserNode }
>();

export interface AudioBridge {
  /** Whether a real AnalyserNode is behind this bridge (diagnostics/tests). */
  readonly real: boolean;
  /** Resume the context — must be called from inside a user gesture on iOS. */
  resume(): void;
  /** Sample the current signal. `dtMs` is the real frame delta. */
  read(playing: boolean, timeSec: number, dtMs: number): FieldSignal;
  destroy(): void;
}

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);

/** Mean of a byte-frequency slice, normalised to 0..1. */
function bandMean(data: Uint8Array, from: number, to: number): number {
  const hi = Math.min(to, data.length);
  if (hi <= from) return 0;
  let sum = 0;
  for (let i = from; i < hi; i++) sum += data[i];
  return sum / (hi - from) / 255;
}

/**
 * The phantom envelope: three slow sines at unrelated rates, evaluated at the
 * track's own playback position. It breathes, it never repeats within a track,
 * and it costs three `Math.sin` calls a frame.
 */
function phantom(timeSec: number): FieldSignal {
  const t = timeSec;
  return {
    level: clamp01(0.52 + 0.22 * Math.sin(t * 0.9) + 0.1 * Math.sin(t * 2.3 + 1.1)),
    swell: clamp01(0.48 + 0.34 * Math.sin(t * 1.7 + 0.4)),
    air: clamp01(0.4 + 0.28 * Math.sin(t * 3.1 + 2.2)),
  };
}

/**
 * Build a bridge for an audio element. Never throws: any failure to construct a
 * real graph falls back to the phantom, because a decorative signal is not
 * worth an exception on a customer's first play.
 */
export function createAudioBridge(el: HTMLAudioElement | null): AudioBridge {
  let ctx: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let bins: Uint8Array | null = null;

  if (el && typeof window !== "undefined" && isAnalysable(el)) {
    try {
      const cached = GRAPHS.get(el);
      if (cached) {
        ctx = cached.ctx;
        analyser = cached.analyser;
      } else {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (Ctor) {
          ctx = new Ctor();
          analyser = ctx.createAnalyser();
          analyser.fftSize = 512;
          // Heavy smoothing in the node itself, before our own follower — two
          // stages of averaging is what keeps a kick drum from being a pop.
          analyser.smoothingTimeConstant = 0.85;
          const source = ctx.createMediaElementSource(el);
          source.connect(analyser);
          // Straight to the speakers as well; the analyser is a tap, not a link
          // in the chain. Forgetting this line is how a player goes silent.
          analyser.connect(ctx.destination);
          GRAPHS.set(el, { ctx, analyser });
        }
      }
      if (analyser) bins = new Uint8Array(analyser.frequencyBinCount);
    } catch {
      ctx = null;
      analyser = null;
      bins = null;
    }
  }

  // Smoothed state, held across frames.
  let level = 0;
  let swell = 0;
  let air = 0;

  return {
    real: analyser !== null,

    resume() {
      if (ctx && ctx.state === "suspended") void ctx.resume().catch(() => {});
    },

    read(playing, timeSec, dtMs) {
      let target: FieldSignal;
      if (!playing) {
        target = SILENCE;
      } else if (analyser && bins) {
        // `Uint8Array<ArrayBuffer>` vs the generic `ArrayBufferLike` in newer
        // TS DOM libs — the buffer here is a plain ArrayBuffer by construction.
        analyser.getByteFrequencyData(bins as Uint8Array<ArrayBuffer>);
        target = {
          // ~86Hz per bin at 44.1kHz: 1..120 is everything musical.
          level: clamp01(bandMean(bins, 1, 120) * 1.6),
          swell: clamp01(bandMean(bins, 1, 8) * 1.35),
          air: clamp01(bandMean(bins, 40, 90) * 2.2),
        };
      } else {
        target = phantom(timeSec);
      }

      // Fast in, slow out. The release constants are the reason this reads as
      // breathing rather than as a meter.
      level = follow(level, target.level, 150, 600, dtMs);
      swell = follow(swell, target.swell, 120, 480, dtMs);
      air = follow(air, target.air, 90, 380, dtMs);
      return { level, swell, air };
    },

    destroy() {
      // The context and graph stay cached against the element (they cannot be
      // rebuilt for it anyway); only this bridge's own references are dropped.
      analyser = null;
      bins = null;
      ctx = null;
    },
  };
}
