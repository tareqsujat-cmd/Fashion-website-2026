/**
 * Which molten field this device gets.
 *
 * Three tiers, all of them *designed* — none is an apology for the others:
 *
 *   molten — the WebGL field. Domain-warped noise, live refraction, audio
 *            reaction. Costs ~0.2ms of GPU on a 336x72 surface.
 *   resin  — pure CSS. Three blurred gradient pools on prime-number clocks,
 *            the exact technique the site's own Atmosphere already runs. Zero
 *            JavaScript per frame; the compositor does all of it.
 *   still  — one composed frame, frozen. No rAF at all. This is what
 *            prefers-reduced-motion gets, and the player is fully usable in it.
 *
 * The detection is deliberately conservative in one direction only: an *unknown*
 * signal never demotes. `navigator.deviceMemory` is Chromium-only, so Safari and
 * Firefox report nothing — reading `undefined` as "low memory" would drop every
 * Mac in the world to the CSS tier. Unknown means unknown.
 */

export type Tier = "molten" | "resin" | "still";

/** The narrow slice of `navigator` we probe. All of it is optional by spec. */
interface CapabilityNavigator extends Navigator {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
}

/**
 * True when a WebGL context can actually be created — not merely when the
 * constructor exists. Some environments expose `WebGLRenderingContext` and then
 * refuse to hand out a context (blocklisted drivers, headless, GPU process
 * crashed). The probe canvas is 1x1 and is released immediately.
 */
export function hasWebGL(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const gl = (canvas.getContext("webgl", { failIfMajorPerformanceCaveat: true }) ??
      canvas.getContext("experimental-webgl")) as WebGLRenderingContext | null;
    if (!gl) return false;
    // Hand the context back rather than waiting for GC — browsers cap the number
    // of live contexts per page (~16), and a leaked probe is one we can't spend.
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/**
 * `failIfMajorPerformanceCaveat` above rejects software rasterisers, which is
 * the behaviour we want: llvmpipe *can* run the shader, at about 4fps.
 */
export function detectTier(): Tier {
  if (typeof window === "undefined") return "still";

  // Reduced motion outranks everything, including a capable GPU. This is a
  // stated preference, not a capability we get to weigh against frame budget.
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return "still";

  const nav = navigator as CapabilityNavigator;

  // Save-Data is an explicit "spend less on my behalf" from the user.
  if (nav.connection?.saveData) return "resin";

  // Only demote on a value we actually received. `<= 4` on a reported 4GB device
  // is a real signal; `undefined <= 4` is false, which is the point.
  if (typeof nav.deviceMemory === "number" && nav.deviceMemory <= 4) return "resin";
  if (typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency <= 4) return "resin";

  return hasWebGL() ? "molten" : "resin";
}
