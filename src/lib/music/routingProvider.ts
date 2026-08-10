import type { MusicProvider, ProviderEvents, ProviderFactory, ProviderId, Track } from "./types";
import { createLocalProvider } from "./localProvider";
import { createSynthProvider } from "./synthProvider";

/**
 * Routing provider — the single provider the store binds to. It lazily creates
 * the right sub-provider for each track (`track.provider`) and delegates. Adding
 * a new legal source (SoundCloud, Spotify, licensed CDN) = add its factory to
 * the map below; the store and UI never change.
 */
const FACTORIES: Record<ProviderId, ProviderFactory> = {
  local: createLocalProvider,
  synth: createSynthProvider,
};

export const createRoutingProvider: ProviderFactory = (events: ProviderEvents): MusicProvider => {
  const cache: Partial<Record<ProviderId, MusicProvider>> = {};
  let active: MusicProvider | null = null;

  const get = (id: ProviderId): MusicProvider => (cache[id] ??= FACTORIES[id](events));
  const all = () => Object.values(cache) as MusicProvider[];

  return {
    id: "local",
    // Only the ACTIVE sub-provider's element, so the analyser follows the source
    // that is actually sounding rather than whichever was created first.
    getElement: () => active?.getElement?.() ?? null,
    load(track: Track) {
      const p = get(track.provider);
      if (active && active !== p) active.pause();
      active = p;
      p.load(track);
    },
    play() {
      active?.play();
    },
    pause() {
      active?.pause();
    },
    seek(seconds: number) {
      active?.seek(seconds);
    },
    setVolume(v: number) {
      all().forEach((p) => p.setVolume(v));
    },
    setMuted(m: boolean) {
      all().forEach((p) => p.setMuted(m));
    },
    destroy() {
      all().forEach((p) => p.destroy());
    },
  };
};
