"use client";

import type { RefObject } from "react";
import type { Tier } from "@/lib/music/tier";

/**
 * The material, in layers. Everything here is decoration — `aria-hidden` from
 * top to bottom — and the controls sit above it in MoltenPlayer.
 *
 *   1  the melt    canvas (molten tier) or three gradient pools (resin/still)
 *   2  the sheen   a specular sweep on a 23s clock, transform-only
 *   3  the glass   a static top meniscus and inner shadow — the depth cue that
 *                  makes layer 1 look like it is *under* something
 *
 * Layer 3 is deliberately static. A moving highlight plus a moving fluid reads
 * as busy; a still lens over a moving fluid reads as glass. It is also free.
 *
 * The resin tier is not a fallback dressed as one: three blurred pools drifting
 * on prime-numbered clocks is the same technique the site's own Atmosphere uses
 * for its architectural light, and it costs zero JavaScript per frame. Under
 * `prefers-reduced-motion` the global rule in globals.css freezes those
 * animations on their final keyframe, which is the composed still the `still`
 * tier is meant to be — so both tiers share one markup path.
 */
export default function MoltenSurface({
  tier,
  canvasRef,
}: {
  tier: Tier;
  canvasRef: RefObject<HTMLCanvasElement | null>;
}) {
  return (
    <div className="molten-vessel" aria-hidden="true">
      {tier === "molten" ? (
        <canvas ref={canvasRef} className="molten-canvas" />
      ) : (
        <div className="molten-resin">
          <span className="molten-pool molten-pool-a" />
          <span className="molten-pool molten-pool-b" />
          <span className="molten-pool molten-pool-c" />
        </div>
      )}
      <span className="molten-sheen" />
      <span className="molten-glass" />
    </div>
  );
}
