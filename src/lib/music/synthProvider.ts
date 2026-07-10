import type { MusicProvider, ProviderEvents, ProviderFactory, Track } from "./types";

/**
 * Generative ambient provider — a built-in, royalty-free "house sound".
 *
 * Synthesises a slow, evolving chord pad with the Web Audio API (no files, no
 * downloads, nothing copyrighted). Each track's `src` names a preset below. This
 * is what plays out of the box; add real files via the local provider whenever
 * you like. The AudioContext is created lazily on first play (a user gesture),
 * respecting autoplay policy.
 */

interface Preset {
  notes: number[]; // chord frequencies (Hz)
  wave: OscillatorType;
  cutoff: number; // lowpass base (Hz)
  lfo: number; // filter drift speed (Hz)
}

const PRESETS: Record<string, Preset> = {
  aurora: { notes: [261.63, 329.63, 392.0, 523.25], wave: "triangle", cutoff: 1200, lfo: 0.05 },
  "noir-velvet": { notes: [220.0, 261.63, 329.63, 440.0], wave: "sine", cutoff: 720, lfo: 0.03 },
  "gold-hour": { notes: [174.61, 261.63, 349.23, 392.0], wave: "triangle", cutoff: 960, lfo: 0.04 },
};
const DEFAULT_PRESET = PRESETS.aurora;
const DURATION = 180; // nominal track length so the progress bar advances

export const createSynthProvider: ProviderFactory = (events: ProviderEvents): MusicProvider => {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let voices: { osc: OscillatorNode; lfo?: OscillatorNode; gain: GainNode }[] = [];
  let volume = 0.6;
  let muted = false;
  let playing = false;
  let elapsed = 0; // seconds into the track
  let startedAt = 0; // ctx time when the current play started
  let timer: ReturnType<typeof setInterval> | null = null;

  const ensure = (): AudioContext => {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
    }
    return ctx;
  };

  const target = () => (muted ? 0 : volume * 0.5); // keep it gently in the background

  const stopVoices = () => {
    const c = ctx;
    if (!c) return;
    for (const v of voices) {
      try {
        v.gain.gain.cancelScheduledValues(c.currentTime);
        v.gain.gain.setTargetAtTime(0, c.currentTime, 0.4);
        v.osc.stop(c.currentTime + 1.2);
        v.lfo?.stop(c.currentTime + 1.2);
      } catch {}
    }
    voices = [];
  };

  const build = (preset: Preset) => {
    const c = ensure();
    stopVoices();
    const now = c.currentTime;
    const filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = preset.cutoff;
    filter.Q.value = 5;
    filter.connect(master!);

    // Slow filter drift for an evolving, breathing texture.
    const lfo = c.createOscillator();
    lfo.frequency.value = preset.lfo;
    const lfoGain = c.createGain();
    lfoGain.gain.value = preset.cutoff * 0.35;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    for (const f of preset.notes) {
      const osc = c.createOscillator();
      osc.type = preset.wave;
      osc.frequency.value = f;
      osc.detune.value = (Math.random() - 0.5) * 7;
      const g = c.createGain();
      g.gain.value = 0;
      osc.connect(g);
      g.connect(filter);
      osc.start();
      g.gain.setTargetAtTime(0.12, now, 1.6); // gentle fade-in
      voices.push({ osc, gain: g, lfo });
    }
  };

  const tick = () => {
    if (!ctx || !playing) return;
    elapsed = ctx.currentTime - startedAt;
    if (elapsed >= DURATION) {
      events.onEnded();
      return;
    }
    events.onTime(elapsed);
  };

  const startTimer = () => {
    if (timer) return;
    timer = setInterval(tick, 250);
  };
  const stopTimer = () => {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  };

  return {
    id: "synth",
    load(track: Track) {
      const preset = PRESETS[track.src] ?? DEFAULT_PRESET;
      elapsed = 0;
      build(preset);
      events.onDuration(DURATION);
      this.play();
    },
    play() {
      const c = ensure();
      void c.resume();
      playing = true;
      startedAt = c.currentTime - elapsed;
      master!.gain.setTargetAtTime(target(), c.currentTime, 0.25);
      startTimer();
      events.onPlay();
    },
    pause() {
      if (!ctx || !master) return;
      elapsed = ctx.currentTime - startedAt;
      playing = false;
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
      stopTimer();
      events.onPause();
    },
    seek(seconds: number) {
      elapsed = Math.max(0, Math.min(DURATION, seconds));
      if (ctx && playing) startedAt = ctx.currentTime - elapsed;
      events.onTime(elapsed);
    },
    setVolume(v: number) {
      volume = Math.max(0, Math.min(1, v));
      if (ctx && master && playing) master.gain.setTargetAtTime(target(), ctx.currentTime, 0.15);
    },
    setMuted(m: boolean) {
      muted = m;
      if (ctx && master && playing) master.gain.setTargetAtTime(target(), ctx.currentTime, 0.15);
    },
    destroy() {
      stopTimer();
      stopVoices();
      if (ctx) {
        void ctx.close();
        ctx = null;
        master = null;
      }
    },
  };
};
