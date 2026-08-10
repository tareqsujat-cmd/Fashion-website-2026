import type { MusicProvider, ProviderEvents, ProviderFactory, Track } from "./types";

/**
 * Local / self-hosted audio provider — the fully-legal default.
 *
 * Plays audio files you own or are licensed to use (self-hosted in
 * /public/music, or a licensed CDN) via a single `HTMLAudioElement`. It supports
 * every player feature natively — play/pause/seek/volume/mute/time/duration/end —
 * with no third-party SDK, no API key, and no terms to violate.
 *
 * Lazy by design: the `Audio` element is created only when the engine mounts,
 * and no network request happens until a track is actually loaded.
 */
export const createLocalProvider: ProviderFactory = (events: ProviderEvents): MusicProvider => {
  const audio = new Audio();
  audio.preload = "metadata";
  // No crossOrigin: lets the element stream cross-origin URLs (e.g. Audius) that
  // don't send CORS headers. (Visual FX uses a mock analyser, so we don't need
  // to read raw audio samples, which is the only thing crossOrigin would enable.)

  const onTime = () => events.onTime(audio.currentTime || 0);
  const onMeta = () => events.onDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
  const onEnded = () => events.onEnded();
  const onPlay = () => events.onPlay();
  const onPause = () => events.onPause();
  const onError = () => events.onError();

  audio.addEventListener("timeupdate", onTime);
  audio.addEventListener("loadedmetadata", onMeta);
  audio.addEventListener("durationchange", onMeta);
  audio.addEventListener("ended", onEnded);
  audio.addEventListener("play", onPlay);
  audio.addEventListener("playing", onPlay);
  audio.addEventListener("pause", onPause);
  audio.addEventListener("error", onError);

  return {
    id: "local",
    getElement: () => audio,
    load(track: Track) {
      audio.src = track.src;
      audio.load();
      // Autoplay is always user-initiated upstream; guard the promise rejection
      // (browsers reject play() if not gesture-driven) so it never throws.
      audio.play().catch(() => events.onPause());
    },
    play() {
      audio.play().catch(() => events.onError());
    },
    pause() {
      audio.pause();
    },
    seek(seconds: number) {
      if (Number.isFinite(seconds)) audio.currentTime = seconds;
    },
    setVolume(v: number) {
      audio.volume = Math.max(0, Math.min(1, v));
    },
    setMuted(m: boolean) {
      audio.muted = m;
    },
    destroy() {
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("durationchange", onMeta);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("playing", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("error", onError);
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    },
  };
};
