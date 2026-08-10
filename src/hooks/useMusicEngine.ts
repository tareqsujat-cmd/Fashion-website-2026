"use client";

import { useEffect } from "react";
import { useAudio, bindProvider } from "@/store/useAudio";
import { createRoutingProvider } from "@/lib/music/routingProvider";
import { DEFAULT_PLAYLIST } from "@/lib/music/playlist";
import type { ProviderEvents, Track } from "@/lib/music/types";

/**
 * Mounts the active music provider and binds it to the store.
 *
 * Called once (from the always-mounted player), so a single provider persists
 * across route changes. The library is CURATED, not fetched: the house decides
 * what plays in the house. `tracks` arrives from the administrator's published
 * playlist; until that panel exists it falls back to the built-in queue.
 *
 * (An earlier version pulled a live library off Audius on mount. It was retired
 * deliberately: it contradicted admin curation, it streamed cross-origin audio
 * the CSP does not sanction, and cross-origin audio cannot be analysed — which
 * is precisely why the field's reaction had to be faked before.)
 *
 * Fully cleaned up on unmount: every listener is removed and the audio element
 * is torn down (no leaks, no orphaned loops).
 */
export function useMusicEngine(tracks?: Track[], startIndex = 0) {
  useEffect(() => {
    const events: ProviderEvents = {
      onTime: (t) => useAudio.getState()._setTime(t),
      onDuration: (d) => useAudio.getState()._setDuration(d),
      onPlay: () => useAudio.getState()._setPlaying(true),
      onPause: () => useAudio.getState()._setPlaying(false),
      onEnded: () => useAudio.getState()._onEnded(),
      onError: () => useAudio.getState()._setError(true),
    };
    const provider = createRoutingProvider(events);
    bindProvider(provider);
    // Apply persisted volume / mute to the fresh element.
    useAudio.getState()._applyOutput();

    return () => {
      bindProvider(null);
      provider.destroy();
    };
  }, []);

  // The queue is separate from the provider's lifetime: an administrator
  // republishing a playlist should swap the library without tearing down audio.
  useEffect(() => {
    const s = useAudio.getState();
    const next = tracks?.length ? tracks : DEFAULT_PLAYLIST;
    // Never yank the queue out from under something that is sounding.
    if (!s.isPlaying) s.setQueue(next, startIndex);
    s.setLibraryLoading(false);
  }, [tracks, startIndex]);
}
