/**
 * Ambience bus — the socket where sound plugs in later.
 *
 * The site is architected "sound-ready": visual sections can declare which
 * room the visitor is in (`setAmbienceScene`), and a future audio engine
 * subscribes (`onAmbienceScene`) to crossfade boutique atmosphere, soft
 * piano, cloth movement — without any visual component changing.
 *
 * Nothing here touches the Web Audio API on purpose: audio must never load,
 * initialise or block until a user gesture invites it. When the time comes,
 * mount one client component that subscribes to this bus and drives
 * `src/hooks/useAudio.ts` (already present) — the visuals stay untouched.
 */

export type AmbienceScene =
  | "boutique" /* the dark walnut rooms — default */
  | "atelier" /* the linen making-rooms */
  | "gallery" /* the lookbook walls */
  | "night"; /* the closing invitation */

type Listener = (scene: AmbienceScene) => void;

let current: AmbienceScene = "boutique";
const listeners = new Set<Listener>();

export function getAmbienceScene(): AmbienceScene {
  return current;
}

/** Sections call this as they take the viewport. Cheap; idempotent. */
export function setAmbienceScene(scene: AmbienceScene): void {
  if (scene === current) return;
  current = scene;
  for (const fn of listeners) fn(scene);
}

/** The future audio engine subscribes here. Returns an unsubscribe. */
export function onAmbienceScene(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
