/**
 * Music engine contracts — the seam between the UI and any music source.
 *
 * The UI (store + components) only ever talks to a `MusicProvider`. Adding a new
 * *legal* source (SoundCloud Widget API, Spotify iframe embed, a licensed audio
 * CDN, …) means implementing this one interface — no UI changes. Nothing here
 * downloads, strips ads, or bypasses any provider's terms.
 */

/**
 * Extend this union when you add a provider (e.g. "soundcloud" | "spotify").
 * "local"  → an audio file you own/licence (HTMLAudioElement).
 * "synth"  → a built-in generative ambient pad (Web Audio, no file, royalty-free).
 */
export type ProviderId = "local" | "synth";

export interface Track {
  id: string;
  title: string;
  artist: string;
  /** Album/cover art URL (optional — a placeholder is shown when absent). */
  artwork?: string;
  /** Which provider plays this track. */
  provider: ProviderId;
  /**
   * Provider-specific locator. For "local": a URL to an audio file you own or
   * are licensed to use (self-hosted in /public/music, or a licensed CDN).
   */
  src: string;
}

/** Callbacks a provider fires to keep the store in sync. */
export interface ProviderEvents {
  onTime: (seconds: number) => void;
  onDuration: (seconds: number) => void;
  onPlay: () => void;
  onPause: () => void;
  onEnded: () => void;
  onError: () => void;
}

/** The imperative surface the store drives. Volume is 0..1. */
export interface MusicProvider {
  readonly id: ProviderId;
  load(track: Track): void;
  play(): void;
  pause(): void;
  seek(seconds: number): void;
  setVolume(v: number): void;
  setMuted(m: boolean): void;
  destroy(): void;
}

export type ProviderFactory = (events: ProviderEvents) => MusicProvider;
