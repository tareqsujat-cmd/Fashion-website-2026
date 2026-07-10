"use client";

import { useEffect } from "react";
import { useAudio, bindProvider } from "@/store/useAudio";
import { createRoutingProvider } from "@/lib/music/routingProvider";
import { fetchAudiusTracks } from "@/lib/music/audius";
import { SYNTH_FALLBACK } from "@/lib/music/playlist";
import type { ProviderEvents } from "@/lib/music/types";

/**
 * Mounts the active music provider and binds it to the store.
 *
 * Called once (in the always-mounted AudioPlayer), so a single provider persists
 * across route changes. Currently the fully-legal local/self-hosted provider; to
 * add SoundCloud / Spotify / a licensed CDN, create the provider by the current
 * track's `provider` id here and swap it on source change — the store and UI
 * need no changes.
 *
 * Fully cleaned up on unmount: every listener is removed and the audio element
 * is torn down (no leaks, no orphaned loops).
 */
export function useMusicEngine() {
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

    // Fetch a live library from the web (Audius). While it loads, the synth
    // fallback plays; if it fails, we keep the fallback. Only swap the queue if
    // the user hasn't already started something.
    let cancelled = false;
    fetchAudiusTracks()
      .then((tracks) => {
        if (cancelled || !tracks.length) return;
        const s = useAudio.getState();
        if (!s.isPlaying) s.setQueue([...tracks, SYNTH_FALLBACK]);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) useAudio.getState().setLibraryLoading(false);
      });

    return () => {
      cancelled = true;
      bindProvider(null);
      provider.destroy();
    };
  }, []);
}
