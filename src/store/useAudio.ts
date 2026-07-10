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
  expanded: boolean;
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
  toggleMute: () => void;
  toggleLoop: () => void;
  toggleShuffle: () => void;
  setExpanded: (v: boolean) => void;
  playAt: (index: number) => void;
  toggleFavorite: (track: Track) => void;
  setQueue: (tracks: Track[]) => void;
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
      expanded: false,
      favorites: [],
      libraryLoading: true,
      _errorStreak: 0,

      play: () => {
        if (get().queue.length === 0) return;
        // First play of a fresh session needs an explicit load (user gesture).
        if (get().duration === 0 && get().currentTime === 0) get()._load();
        else provider?.play();
        set({ isPlaying: true });
      },
      pause: () => {
        provider?.pause();
        set({ isPlaying: false });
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
        set({ volume, muted });
        get()._applyOutput();
      },
      toggleMute: () => {
        set({ muted: !get().muted });
        get()._applyOutput();
      },
      toggleLoop: () => set({ loop: !get().loop }),
      toggleShuffle: () => set({ shuffle: !get().shuffle }),
      setExpanded: (expanded) => set({ expanded }),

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
      // Replace the queue with the fetched web library (keeps playback settings).
      setQueue: (queue) => {
        if (!queue.length) return;
        set({ queue, currentIndex: 0, currentTime: 0, duration: 0, error: false, _errorStreak: 0 });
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
      }),
    },
  ),
);
