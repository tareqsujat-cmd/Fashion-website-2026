"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { MusicProvider, Track } from "@/lib/music/types";
import { DEFAULT_PLAYLIST } from "@/lib/music/playlist";

/**
 * Global player state, driven through a single {@link MusicProvider} (bound by
 * the engine hook). The provider is a module singleton, so there is never more
 * than one audio source and imperative controls work without prop-drilling.
 *
 * Lives in the root layout → persists across route changes. Only settings +
 * favourites persist to localStorage; the queue is the curated house playlist
 * and autoplay is always user-initiated.
 */

let provider: MusicProvider | null = null;

export function bindProvider(p: MusicProvider | null) {
  provider = p;
}

/** Returns the element the analyser taps, when the active provider has one. */
export function providerElement(): HTMLAudioElement | null {
  return provider?.getElement?.() ?? null;
}

/**
 * The player's three postures.
 *
 * seal    — the resting jewel. 56px, no transport visible.
 * dock    — the bar: transport, title, progress, volume.
 * atelier — the bar plus the queue.
 *
 * It is a posture, not a boolean, because the transitions between them are not
 * symmetrical: Escape steps atelier -> dock -> seal, and desktop hover only ever
 * moves between the first two.
 */
export type DockState = "seal" | "dock" | "atelier";

interface AudioState {
  queue: Track[];
  currentIndex: number;
  isPlaying: boolean;
  volume: number; // 0..1
  muted: boolean;
  loop: boolean;
  shuffle: boolean;
  currentTime: number;
  duration: number;
  error: boolean;
  dock: DockState;
  /** The one-time "Sound on" invitation has been shown and dismissed. */
  invited: boolean;
  /**
   * The visitor explicitly stopped the music. Persisted, and checked before any
   * arrival autoplay: a house that starts singing again on the next page after
   * being told no is the behaviour that makes autoplay hated.
   *
   * Set only by the `pause` ACTION — never by `_setPlaying(false)`, which also
   * fires when a browser blocks playback or a track ends, neither of which is
   * the visitor saying no.
   */
  silenced: boolean;
  /** The visitor has moved the volume, so the admin default no longer applies. */
  volumeTouched: boolean;
  favorites: Track[];
  libraryLoading: boolean; // true while fetching the live web library
  _errorStreak: number; // consecutive failed tracks (for graceful auto-skip)

  play: () => void;
  pause: () => void;
  toggle: () => void;
  next: (auto?: boolean) => void;
  prev: () => void;
  seek: (time: number) => void;
  setVolume: (v: number) => void;
  applyDefaultVolume: (v: number) => void;
  toggleMute: () => void;
  toggleLoop: () => void;
  toggleShuffle: () => void;
  setDock: (v: DockState) => void;
  /** Escape / collapse: atelier -> dock -> seal, one step at a time. */
  collapse: () => void;
  dismissInvitation: () => void;
  playAt: (index: number) => void;
  toggleFavorite: (track: Track) => void;
  setQueue: (tracks: Track[], startIndex?: number) => void;
  setLibraryLoading: (v: boolean) => void;

  // internal — driven by the engine/provider
  _load: () => void;
  _setTime: (t: number) => void;
  _setDuration: (d: number) => void;
  _setPlaying: (p: boolean) => void;
  _setError: (e: boolean) => void;
  _onEnded: () => void;
  _applyOutput: () => void;
}

export const useAudio = create<AudioState>()(
  persist(
    (set, get) => ({
      queue: DEFAULT_PLAYLIST,
      currentIndex: 0,
      isPlaying: false,
      volume: 0.6,
      muted: false,
      loop: false,
      shuffle: false,
      currentTime: 0,
      duration: 0,
      error: false,
      dock: "seal",
      invited: false,
      silenced: false,
      volumeTouched: false,
      favorites: [],
      libraryLoading: true,
      _errorStreak: 0,

      play: () => {
        if (get().queue.length === 0) return;
        // First play of a fresh session needs an explicit load (user gesture).
        if (get().duration === 0 && get().currentTime === 0) get()._load();
        else provider?.play();
        // Asking for sound withdraws any previous "no".
        set({ isPlaying: true, silenced: false });
      },
      pause: () => {
        provider?.pause();
        set({ isPlaying: false, silenced: true });
      },
      toggle: () => {
        if (get().queue.length === 0) return;
        if (get().isPlaying) get().pause();
        else get().play();
      },

      next: (auto = false) => {
        const { queue, currentIndex, shuffle, isPlaying } = get();
        if (queue.length === 0) return;
        let idx: number;
        if (shuffle && queue.length > 1) {
          do {
            idx = Math.floor(Math.random() * queue.length);
          } while (idx === currentIndex);
        } else {
          idx = (currentIndex + 1) % queue.length;
        }
        set({ currentIndex: idx, currentTime: 0, duration: 0, error: false });
        if (isPlaying || auto) get()._load();
      },
      prev: () => {
        const { queue, currentIndex, currentTime } = get();
        if (queue.length === 0) return;
        if (currentTime > 3 && provider) {
          provider.seek(0);
          set({ currentTime: 0 });
          return;
        }
        const idx = (currentIndex - 1 + queue.length) % queue.length;
        set({ currentIndex: idx, currentTime: 0, duration: 0, error: false });
        get()._load();
      },

      seek: (time) => {
        provider?.seek(time);
        set({ currentTime: time });
      },
      setVolume: (v) => {
        const volume = Math.max(0, Math.min(1, v));
        const muted = volume === 0;
        set({ volume, muted, volumeTouched: true });
        get()._applyOutput();
      },
      /** The administrator's opening volume — only until a visitor sets their own. */
      applyDefaultVolume: (v) => {
        if (get().volumeTouched) return;
        set({ volume: Math.max(0, Math.min(1, v)) });
        get()._applyOutput();
      },
      toggleMute: () => {
        set({ muted: !get().muted });
        get()._applyOutput();
      },
      toggleLoop: () => set({ loop: !get().loop }),
      toggleShuffle: () => set({ shuffle: !get().shuffle }),
      setDock: (dock) => set({ dock }),
      collapse: () =>
        set((s) => ({ dock: s.dock === "atelier" ? "dock" : "seal" })),
      dismissInvitation: () => set({ invited: true }),

      playAt: (index) => {
        if (index < 0 || index >= get().queue.length) return;
        set({ currentIndex: index, currentTime: 0, duration: 0, error: false, isPlaying: true, _errorStreak: 0 });
        get()._load();
      },
      toggleFavorite: (track) =>
        set((s) => ({
          favorites: s.favorites.some((f) => f.id === track.id)
            ? s.favorites.filter((f) => f.id !== track.id)
            : [track, ...s.favorites].slice(0, 30),
        })),
      /* Replace the running order (keeps playback settings). `startIndex` is the
         administrator's opening track; it is clamped, because a published index
         can outlive the song it pointed at. */
      setQueue: (queue, startIndex = 0) => {
        if (!queue.length) return;
        const currentIndex = Math.min(Math.max(0, Math.trunc(startIndex)), queue.length - 1);
        set({
          queue,
          currentIndex,
          currentTime: 0,
          duration: 0,
          error: false,
          _errorStreak: 0,
        });
      },
      setLibraryLoading: (libraryLoading) => set({ libraryLoading }),

      _load: () => {
        const { queue, currentIndex } = get();
        const track = queue[currentIndex];
        if (!track || !provider) return;
        provider.load(track);
        get()._applyOutput();
      },
      _applyOutput: () => {
        const { volume, muted } = get();
        provider?.setVolume(volume);
        provider?.setMuted(muted);
      },
      _setTime: (currentTime) => set({ currentTime }),
      // A track loading/playing successfully clears the error streak.
      _setDuration: (duration) => set({ duration, _errorStreak: 0 }),
      _setPlaying: (isPlaying) => set(isPlaying ? { isPlaying, _errorStreak: 0, error: false } : { isPlaying }),
      _setError: (error) => {
        if (!error) {
          set({ error: false });
          return;
        }
        // A track failed (e.g. a missing/unplayable file). Skip to the next one;
        // if the whole queue fails, stop and surface the error (no infinite loop).
        const streak = get()._errorStreak + 1;
        if (streak >= get().queue.length) {
          set({ error: true, isPlaying: false, _errorStreak: 0 });
          return;
        }
        set({ _errorStreak: streak, error: false });
        get().next(true);
      },
      _onEnded: () => {
        if (get().loop && provider) {
          provider.seek(0);
          provider.play();
        } else {
          get().next(true);
        }
      },
    }),
    {
      name: "mn-audio",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        volume: s.volume,
        muted: s.muted,
        loop: s.loop,
        shuffle: s.shuffle,
        favorites: s.favorites,
        // Remembered so the invitation is offered once, not on every visit.
        invited: s.invited,
        // Remembered so "no" survives a page change.
        silenced: s.silenced,
        volumeTouched: s.volumeTouched,
      }),
    },
  ),
);
