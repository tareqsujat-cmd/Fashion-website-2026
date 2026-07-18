/**
 * Typed access to the page's Lenis instance (set by SmoothScroll).
 *
 * Lenis ships an ambient global `window.lenis` typed as a config snapshot,
 * which shadows the real instance type — so every consumer casts through
 * this one helper instead of five components inventing their own cast.
 */
interface LenisControls {
  stop: () => void;
  start: () => void;
}

export function pageLenis(): LenisControls | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { lenis?: LenisControls }).lenis;
}
