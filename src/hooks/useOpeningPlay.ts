"use client";

import { useEffect } from "react";
import { useAudio } from "@/store/useAudio";

/**
 * "Play as soon as the site opens" — as close as a browser permits.
 *
 * ── The constraint, plainly ───────────────────────────────────────────────
 * Chrome, Safari and Firefox all refuse `play()` with sound before the visitor
 * has interacted with the page. This is not a setting we can flip: Chrome gates
 * it on a per-domain Media Engagement Index, Safari on an explicit per-site
 * preference, Firefox on a permission. A first-time visitor will be refused.
 * Anything on the web that appears to autoplay is either muted or is talking to
 * someone who has been there before.
 *
 * ── So this does two things ───────────────────────────────────────────────
 * 1. Tries immediately. Returning visitors with engagement really do get sound
 *    on arrival, and the attempt is what builds that engagement score.
 * 2. If refused, arms a ONE-SHOT listener for the first real interaction —
 *    pointer, key, touch or wheel — and starts there. In practice music begins
 *    the moment the visitor does anything at all.
 *
 * ── And one thing it refuses to do ────────────────────────────────────────
 * It never restarts music the visitor has switched off. `silenced` is set when
 * they pause and persists, so navigating to a second page does not put the
 * music back on. A site that re-imposes sound after being told no is the exact
 * behaviour that makes autoplay hated, and it is worth more than the autoplay.
 */
export function useOpeningPlay(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;

    const s = useAudio.getState();
    // Already sounding (a client-side route change), or the visitor has said no.
    if (s.isPlaying || s.silenced || s.queue.length === 0) return;

    let armed = true;
    let cleanup = () => {};

    const startNow = () => {
      const cur = useAudio.getState();
      if (!armed || cur.isPlaying || cur.silenced) return;
      armed = false;
      cleanup();
      cur.play();
    };

    // A gesture is a gesture: `capture` and `once` so we see it before any
    // handler can stop propagation, and never fire twice.
    const events = ["pointerdown", "keydown", "touchstart", "wheel"] as const;
    const onGesture = () => startNow();
    const opts: AddEventListenerOptions = { capture: true, once: true, passive: true };
    events.forEach((e) => window.addEventListener(e, onGesture, opts));
    cleanup = () => events.forEach((e) => window.removeEventListener(e, onGesture, opts));

    /* The optimistic attempt. `play()` in the store is fire-and-forget, so the
       browser's refusal surfaces as the provider reporting "paused" rather than
       as a rejected promise here — which is exactly why the gesture listener
       above is armed FIRST and left armed. If the attempt succeeds, the store
       flips to playing and the listener disarms itself on the next gesture
       without doing anything. */
    s.play();

    return () => {
      armed = false;
      cleanup();
    };
    // Intentionally keyed on `enabled` alone: this is an arrival behaviour, not
    // a subscription. Everything else is read imperatively from the store.
  }, [enabled]);
}
