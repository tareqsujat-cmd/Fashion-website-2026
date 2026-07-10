/**
 * AtmosphereBackground — the fixed, full-viewport backdrop behind every page.
 *
 * Replaces the previous Vanta.js "Clouds" WebGL background. It reproduces the
 * same dark, atmospheric look with **pure CSS** — no three.js, no WebGL context,
 * no rAF loop — so it costs nothing on the main thread or GPU beyond a couple of
 * slow, GPU-composited transforms (which pause under prefers-reduced-motion).
 *
 * Server Component (no "use client"): it renders identical HTML on the server
 * and needs no JS at all.
 */
export default function AtmosphereBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 h-full w-full overflow-hidden"
      style={{ background: "radial-gradient(120% 90% at 50% 0%, #0b1220 0%, #060708 60%, #030405 100%)" }}
    >
      {/* Soft drifting "cloud" glows — transform-only, GPU-composited. */}
      <div
        className="absolute left-1/2 top-[-20%] h-[80vmax] w-[80vmax] -translate-x-1/2 opacity-70 will-change-transform motion-safe:animate-[atmosphere-a_46s_ease-in-out_infinite]"
        style={{ background: "radial-gradient(closest-side, rgba(58,86,133,0.28), rgba(58,86,133,0) 70%)" }}
      />
      <div
        className="absolute left-[15%] top-[10%] h-[60vmax] w-[60vmax] opacity-60 will-change-transform motion-safe:animate-[atmosphere-b_61s_ease-in-out_infinite]"
        style={{ background: "radial-gradient(closest-side, rgba(166,181,212,0.14), rgba(166,181,212,0) 70%)" }}
      />
      <div
        className="absolute right-[8%] top-[-8%] h-[46vmax] w-[46vmax] opacity-50 will-change-transform motion-safe:animate-[atmosphere-a_53s_ease-in-out_infinite_reverse]"
        style={{ background: "radial-gradient(closest-side, rgba(174,141,82,0.10), rgba(174,141,82,0) 70%)" }}
      />

      {/* Grain + readability vignette — one composited overlay. */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.045'/%3E%3C/svg%3E\")," +
            "linear-gradient(180deg, rgba(6,7,8,0.04) 0%, rgba(6,7,8,0) 45%, rgba(6,7,8,0.26) 100%)," +
            "radial-gradient(120% 100% at 50% 0%, rgba(6,7,8,0) 0%, rgba(6,7,8,0.12) 60%, rgba(6,7,8,0.5) 100%)",
        }}
      />
    </div>
  );
}
