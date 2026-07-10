"use client";

import { useEffect, useRef } from "react";
import { useAudio } from "@/store/useAudio";

/**
 * Audio-reactive canvas backdrop for the floating mini-player — laser beams +
 * glitter flow behind the controls. Intense while playing, a slow breathing
 * pulse while paused. Reads the store imperatively each frame (no re-renders).
 *
 * All motion is driven by one ENERGY object {amp, bass, treble}; a mock beat
 * feeds it by default (swap for a Web Audio AnalyserNode to react to real
 * frequency data). DPR-aware, capped particle budget, pauses on hidden tab,
 * honors prefers-reduced-motion, fully cleaned up on unmount.
 */
const NEON = ["255,45,120", "34,224,230", "230,180,90"]; // magenta · cyan · gold

interface Beam { color: string; lane: number; slope: number; len: number; base: number; x: number; width: number; seed: number }
interface Speck { x: number; y: number; vx: number; vy: number; r: number; tw: number; tws: number; hue: string }

export default function PlayerFX() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0, H = 0, seeded = false, raf = 0, last = performance.now();

    const beams: Beam[] = [];
    const glitter: Speck[] = [];

    const spawnBeam = (b?: Beam): Beam => {
      const beam = b ?? ({} as Beam);
      beam.color = NEON[(Math.random() * NEON.length) | 0];
      beam.lane = Math.random();
      beam.slope = (Math.random() - 0.5) * 0.4;
      beam.len = 40 + Math.random() * 120;
      beam.base = 0.6 + Math.random() * 1.6;
      beam.x = -beam.len - Math.random() * (W || 200);
      beam.width = 0.8 + Math.random() * 1.1;
      beam.seed = Math.random() * 6.28;
      return beam;
    };

    const newSpeck = (scatter: boolean): Speck => ({
      x: Math.random() * W,
      y: scatter ? Math.random() * H : H + 3,
      vx: (Math.random() - 0.5) * 0.2,
      vy: -(0.1 + Math.random() * 0.4),
      r: 0.35 + Math.random() * 1.2,
      tw: Math.random() * 6.28,
      tws: 1.5 + Math.random() * 3,
      hue: Math.random() < 0.68 ? "230,200,140" : Math.random() < 0.5 ? "255,255,255" : "34,224,230",
    });

    const seedGlitter = () => {
      const target = Math.min(90, Math.max(14, Math.round((W * H) / 700)));
      glitter.length = 0;
      for (let i = 0; i < target; i++) glitter.push(newSpeck(true));
    };

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = Math.max(1, Math.round(r.width));
      H = Math.max(1, Math.round(r.height));
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!seeded && W > 1 && H > 1) {
        for (let i = 0; i < 5; i++) beams.push(spawnBeam());
        seedGlitter();
        seeded = true;
      }
    };

    // Mock energy — reacts to real play/pause + volume from the store.
    const energy = () => {
      const t = performance.now() / 1000;
      const s = useAudio.getState();
      if (!s.isPlaying) {
        const breathe = 0.5 + 0.5 * Math.sin(t * 0.9);
        return { amp: 0.1 + 0.05 * breathe, bass: 0.07 + 0.05 * breathe, treble: 0.06 };
      }
      const beat = Math.pow(0.5 + 0.5 * Math.sin(t * Math.PI * 2), 5);
      const swing = 0.5 + 0.5 * Math.sin(t * Math.PI * 4 + 1.1);
      const treble = 0.28 + 0.45 * Math.abs(Math.sin(t * 9)) * (0.6 + 0.4 * swing);
      const vol = s.muted ? 0.3 : 0.5 + 0.5 * s.volume;
      return { amp: (0.32 + 0.5 * beat + 0.12 * swing) * vol, bass: beat * vol, treble: treble * vol };
    };

    const stroke = (x1: number, y1: number, x2: number, y2: number, rgb: string, w: number, a: number) => {
      const g = ctx.createLinearGradient(x1, y1, x2, y2);
      g.addColorStop(0, `rgba(${rgb},0)`);
      g.addColorStop(1, `rgba(${rgb},${a})`);
      ctx.strokeStyle = g;
      ctx.lineWidth = w;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now / 1000;
      const e = energy();

      ctx.clearRect(0, 0, W, H);

      // Soft bass-reactive floor glow (magenta).
      const glow = ctx.createLinearGradient(0, H, 0, 0);
      glow.addColorStop(0, `rgba(255,45,120,${0.04 + e.bass * 0.12})`);
      glow.addColorStop(1, "rgba(255,45,120,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      ctx.globalCompositeOperation = "lighter";

      if (!reduced) {
        // Lasers — shoot across; faster/brighter when loud.
        const speedGain = 0.4 + e.amp * 3.4;
        for (const b of beams) {
          b.x += b.base * speedGain * dt * 60;
          if (b.x - b.len > W + 16) spawnBeam(b);
          const y = b.lane * (H - 8) + 4;
          const flick = 0.55 + 0.45 * Math.sin(t * 6 + b.seed);
          const intensity = (0.16 + e.amp * 0.8) * flick;
          const x1 = b.x - b.len, x2 = b.x, y2 = y + b.slope * b.len;
          stroke(x1, y, x2, y2, b.color, b.width * 3, intensity * 0.26);
          stroke(x1, y, x2, y2, b.color, b.width, intensity * 0.9);
          ctx.globalAlpha = Math.min(1, intensity * 1.1);
          ctx.fillStyle = `rgba(255,255,255,${0.45 * flick})`;
          ctx.beginPath();
          ctx.arc(x2, y2, b.width, 0, 6.283);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }

      // Glitter — drifting sequins; beats lift them.
      const lift = 1 + e.bass * 2;
      for (let i = 0; i < glitter.length; i++) {
        const p = glitter[i];
        p.x += p.vx * dt * 60;
        p.y += p.vy * (reduced ? 0.3 : lift) * dt * 60;
        if (p.y < -3 || p.x < -3 || p.x > W + 3) {
          glitter[i] = newSpeck(false);
          continue;
        }
        const twinkle = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * p.tws + p.tw), 2);
        const a = twinkle * (0.5 + e.treble * 0.9);
        ctx.globalAlpha = Math.min(1, a);
        ctx.fillStyle = `rgba(${p.hue},1)`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, 6.283);
        ctx.fill();
        if (p.r > 1 && twinkle > 0.84) {
          const s = p.r * 3 * twinkle;
          ctx.strokeStyle = `rgba(${p.hue},${a * 0.8})`;
          ctx.lineWidth = 0.5;
          ctx.beginPath();
          ctx.moveTo(p.x - s, p.y);
          ctx.lineTo(p.x + s, p.y);
          ctx.moveTo(p.x, p.y - s);
          ctx.lineTo(p.x, p.y + s);
          ctx.stroke();
        }
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    const stop = () => {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    const onVis = () => (document.hidden ? stop() : start());

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    document.addEventListener("visibilitychange", onVis);
    start();

    return () => {
      stop();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />;
}
