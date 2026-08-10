"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createField, drawField, type Field } from "@/lib/crystal-engine";
import {
  CRYSTAL_LIMITS,
  DEFAULT_THEME,
  getPreset,
  PRESETS,
  themeToCssVars,
  type CrystalConfig,
  type ThemeConfig,
} from "@/lib/theme";
import type { EdgeKey, ShapeSetKey } from "@/lib/crystal-engine";
import { publishTheme, resetTheme, type ThemeActionState } from "./actions";

/**
 * The appearance editor.
 *
 * A live crystal canvas (the very engine the storefront runs, so what an
 * administrator tunes is exactly what ships) sits over a palette preview that
 * re-skins itself through the same CSS-variable injection the storefront uses.
 * Slider drags never rebuild the field — the loop reads the latest dials from a
 * ref each frame; only shape, edge or density (which change the sprite set or
 * the count) trigger a rebuild. Publish and Reset are server actions; the local
 * state is a draft until the moment Publish succeeds.
 */

const SHAPE_LABELS: Record<ShapeSetKey, string> = {
  geo: "Geometric",
  mixed: "Mixed",
  soft: "Soft / organic",
};
const EDGE_LABELS: Record<EdgeKey, string> = {
  wire: "Edge-lit",
  glass: "Filled glass",
  both: "Both",
};

export default function AppearanceEditor({ initial }: { initial: ThemeConfig }) {
  const [theme, setTheme] = useState<ThemeConfig>(initial);
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState<ThemeActionState>({});
  const [pending, startTransition] = useTransition();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Live crystal params, read each frame so slider drags stay smooth without
  // rebuilding the field. Synced through an effect (never written in render).
  const liveRef = useRef<CrystalConfig>(theme.crystal);
  useEffect(() => {
    liveRef.current = theme.crystal;
  }, [theme.crystal]);

  const patchCrystal = (patch: Partial<CrystalConfig>) => {
    setTheme((t) => ({ ...t, crystal: { ...t.crystal, ...patch } }));
    setDirty(true);
    setStatus({});
  };
  const patchTheme = (patch: Partial<ThemeConfig>) => {
    setTheme((t) => ({ ...t, ...patch }));
    setDirty(true);
    setStatus({});
  };

  // Rebuild the field only when the sprite set or the population changes.
  const { shapeSet, edge, density } = theme.crystal;
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0;
    let h = 0;
    let field: Field | null = null;
    let raf = 0;
    let last = performance.now();
    let running = true;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    field = createField(shapeSet, edge, density, false, dpr);

    const tick = (now: number) => {
      if (!running) return;
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      ctx.clearRect(0, 0, w, h);
      if (field) {
        const c = liveRef.current;
        drawField(ctx, field, w, h, dt, {
          visibility: c.visibility,
          scale: c.scale,
          drift: c.drift,
          spin: c.spin,
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const onVis = () => {
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(raf);
      } else if (!running) {
        running = true;
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [shapeSet, edge, density]);

  const previewVars = themeToCssVars(theme);
  const activeAccent =
    theme.accent ?? getPreset(theme.presetKey).tokens["--color-gold"] ?? "#C9A265";

  const doPublish = () =>
    startTransition(async () => {
      const r = await publishTheme(theme);
      setStatus(r);
      if (r.success) setDirty(false);
    });
  const doReset = () =>
    startTransition(async () => {
      const r = await resetTheme();
      if (r.success) {
        setTheme(DEFAULT_THEME);
        setDirty(false);
      }
      setStatus(r);
    });

  const pool = theme.poolIntensity;

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[1.1fr_1fr]">
      {/* ── Live preview ─────────────────────────────────────────────────── */}
      <div className="lg:sticky lg:top-6 lg:self-start">
        <div
          style={previewVars}
          className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-white/10"
        >
          {/* ground — built from the palette tokens, same as the storefront */}
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(168deg, var(--color-ink) 0%, var(--color-noir) 48%, var(--color-navy-deep) 78%, var(--color-navy-deep) 100%)",
            }}
          />
          {/* two light pools, scaled by the pool-intensity dial */}
          <div
            className="absolute -inset-[20%]"
            style={{
              opacity: pool,
              background:
                "radial-gradient(46% 40% at 27% 22%, rgba(201,162,101,0.26), transparent 72%)",
            }}
          />
          <div
            className="absolute -inset-[20%]"
            style={{
              opacity: pool,
              background:
                "radial-gradient(52% 44% at 76% 82%, rgba(92,54,28,0.55), transparent 74%)",
            }}
          />
          {/* the real crystal field */}
          <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

          {/* mock storefront, so the palette can be judged against content */}
          <div className="relative flex h-full flex-col p-5">
            <div className="flex items-center justify-between">
              <span className="font-display text-lg font-medium tracking-[0.14em] text-cream">
                TAREQ&nbsp;&amp;&nbsp;CO
              </span>
              <span className="font-sans-luxe text-[9px] uppercase tracking-[0.3em] text-gold">
                Preview
              </span>
            </div>
            <div className="mt-auto grid grid-cols-3 gap-3">
              {["Aria Wrap Coat", "Cumulus Knit", "Celeste Foulard"].map((n) => (
                <div
                  key={n}
                  className="overflow-hidden rounded-lg border border-cream/10 bg-charcoal"
                >
                  <div
                    className="aspect-[3/4]"
                    style={{
                      background:
                        "radial-gradient(120% 90% at 30% 15%, rgba(201,162,101,0.16), transparent 60%), linear-gradient(160deg, var(--color-slate), var(--color-ink))",
                    }}
                  />
                  <div className="px-2 py-1.5">
                    <p className="truncate font-display text-[11px] text-cream">{n}</p>
                    <p className="font-sans-luxe text-[9px] text-gold">৳ —</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-ash">
          A faithful preview — the same field engine and the same palette injection
          the storefront uses. The published site also carries the drifting light
          pools and scroll warmth, which this still frame only hints at.
        </p>
      </div>

      {/* ── Controls ─────────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-7">
        {/* Palette presets */}
        <section>
          <SectionLabel>Palette</SectionLabel>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {PRESETS.map((p) => {
              const active = p.key === theme.presetKey;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => patchTheme({ presetKey: p.key, accent: null })}
                  aria-pressed={active}
                  title={p.blurb}
                  className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                    active
                      ? "border-gold bg-gold/10"
                      : "border-white/12 hover:border-white/30"
                  }`}
                >
                  <span className="flex shrink-0 overflow-hidden rounded-md border border-white/10">
                    {p.swatch.map((c) => (
                      <span key={c} className="h-6 w-3" style={{ backgroundColor: c }} />
                    ))}
                  </span>
                  <span
                    className={`font-sans-luxe text-[10px] uppercase tracking-wide-luxe ${
                      active ? "text-gold-soft" : "text-mist"
                    }`}
                  >
                    {p.name}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Accent */}
        <section>
          <SectionLabel>Accent</SectionLabel>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-3 rounded-xl border border-white/12 px-3 py-2">
              <input
                type="color"
                value={activeAccent}
                onChange={(e) => patchTheme({ accent: e.target.value })}
                aria-label="Accent colour"
                className="h-7 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
              />
              <span className="dash-num font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-mist">
                {activeAccent}
              </span>
            </label>
            <button
              type="button"
              onClick={() => patchTheme({ accent: null })}
              disabled={theme.accent === null}
              className="rounded-full border border-white/15 px-4 py-2 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-mist transition-colors hover:text-cream disabled:opacity-35"
            >
              Preset default
            </button>
          </div>
        </section>

        {/* The field */}
        <section>
          <SectionLabel>The field</SectionLabel>

          <div className="mt-3 flex flex-col gap-2">
            <ToggleRow
              label="Shape set"
              value={theme.crystal.shapeSet}
              options={Object.entries(SHAPE_LABELS) as [ShapeSetKey, string][]}
              onChange={(v) => patchCrystal({ shapeSet: v })}
            />
            <ToggleRow
              label="Edge"
              value={theme.crystal.edge}
              options={Object.entries(EDGE_LABELS) as [EdgeKey, string][]}
              onChange={(v) => patchCrystal({ edge: v })}
            />
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Slider
              label="Visibility"
              value={theme.crystal.visibility}
              range={CRYSTAL_LIMITS.visibility}
              onChange={(v) => patchCrystal({ visibility: v })}
            />
            <Slider
              label="Density"
              value={theme.crystal.density}
              range={CRYSTAL_LIMITS.density}
              onChange={(v) => patchCrystal({ density: v })}
            />
            <Slider
              label="Scale"
              value={theme.crystal.scale}
              range={CRYSTAL_LIMITS.scale}
              onChange={(v) => patchCrystal({ scale: v })}
            />
            <Slider
              label="Drift"
              value={theme.crystal.drift}
              range={CRYSTAL_LIMITS.drift}
              onChange={(v) => patchCrystal({ drift: v })}
            />
            <Slider
              label="Spin"
              value={theme.crystal.spin}
              range={CRYSTAL_LIMITS.spin}
              onChange={(v) => patchCrystal({ spin: v })}
            />
            <Slider
              label="Light pools"
              value={theme.poolIntensity}
              range={CRYSTAL_LIMITS.poolIntensity}
              onChange={(v) => patchTheme({ poolIntensity: v })}
            />
          </div>
        </section>

        {/* Publish bar */}
        <div className="flex flex-wrap items-center gap-4 border-t border-white/10 pt-6">
          <button
            type="button"
            onClick={doPublish}
            disabled={pending || !dirty}
            className="rounded-full bg-gold px-7 py-3 font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-navy-deep transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {pending ? "Working…" : dirty ? "Publish to storefront" : "Published"}
          </button>
          <button
            type="button"
            onClick={doReset}
            disabled={pending}
            className="rounded-full border border-white/20 px-6 py-3 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-cream transition-colors hover:bg-white/5 disabled:opacity-40"
          >
            Reset to house default
          </button>
          {status.success && (
            <span className="font-sans-luxe text-[11px] text-gold-soft" role="status">
              {status.success}
            </span>
          )}
          {status.error && (
            <span className="font-sans-luxe text-[11px] text-bordeaux-soft" role="alert">
              {status.error}
            </span>
          )}
          {dirty && !status.success && (
            <span className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
              Unpublished changes
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── small building blocks ─────────────────────────────────────────────────*/

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
      {children}
    </p>
  );
}

function Slider({
  label,
  value,
  range,
  onChange,
}: {
  label: string;
  value: number;
  range: readonly [number, number];
  onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between">
        <span className="font-sans-luxe text-[9px] uppercase tracking-wide-luxe text-ash">
          {label}
        </span>
        <span className="dash-num font-sans-luxe text-[11px] text-gold-soft">
          {value.toFixed(2)}
        </span>
      </span>
      <input
        type="range"
        min={range[0]}
        max={range[1]}
        step={0.05}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="mt-2 h-0.5 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-gold"
      />
    </label>
  );
}

function ToggleRow<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-16 shrink-0 font-sans-luxe text-[9px] uppercase tracking-wide-luxe text-ash">
        {label}
      </span>
      <div className="flex flex-wrap gap-1.5">
        {options.map(([key, text]) => {
          const active = key === value;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onChange(key)}
              aria-pressed={active}
              className={`rounded-full border px-3.5 py-1.5 font-sans-luxe text-[9px] uppercase tracking-wide-luxe transition-colors ${
                active
                  ? "border-gold bg-gold/10 text-gold-soft"
                  : "border-white/15 text-mist hover:text-cream"
              }`}
            >
              {text}
            </button>
          );
        })}
      </div>
    </div>
  );
}
