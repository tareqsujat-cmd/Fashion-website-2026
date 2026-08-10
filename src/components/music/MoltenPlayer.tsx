"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  PiCaretDownBold,
  PiCaretUpBold,
  PiPauseFill,
  PiPlayFill,
  PiSkipBackFill,
  PiSkipForwardFill,
  PiSpeakerHighFill,
  PiSpeakerSimpleSlashFill,
} from "react-icons/pi";
import { useAudio, providerElement, type DockState } from "@/store/useAudio";
import { useUI } from "@/store/useStore";
import { useMusicEngine } from "@/hooks/useMusicEngine";
import { useOpeningPlay } from "@/hooks/useOpeningPlay";
import type { MusicConfig } from "@/lib/music/config";
import { useMoltenField, type MoltenState } from "@/hooks/useMoltenField";
import { createAudioBridge, type AudioBridge } from "@/lib/music/analyser";
import { detectTier, type Tier } from "@/lib/music/tier";
import { formatTime, seekValueText, volumeValueText } from "@/lib/music/format";
import { useFocusTrap } from "@/hooks/useFocusTrap";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import MoltenSurface from "./MoltenSurface";
import type { Track } from "@/lib/music/types";

/**
 * THE SEAL — the house's sound, as an object rather than a control panel.
 *
 * At rest it is a 56px molten seal in the corner: 0.2% of a desktop viewport,
 * and deliberately unreadable as a "media player". Hover or focus opens it into
 * the dock; the expand caret opens the atelier with the queue. It never
 * autoplays, ever — sound is a thing a person asks for.
 *
 * ── The render contract ───────────────────────────────────────────────────
 * Nothing in this component re-renders during playback. Position, the seek
 * rail and the clock are written straight to the DOM from a Zustand
 * subscription that lives outside React (see the effect marked THE HOT PATH).
 * React state here changes only for things a person did: posture, track, play
 * state, volume. If you find yourself adding `currentTime` to a selector,
 * that is four renders a second for the life of the session — don't.
 *
 * ── The legibility rule ───────────────────────────────────────────────────
 * Type never sits over the bright end of the fluid. The shader dims the field
 * to 42% past the seal well (the "type shelf"), and the plate behind the meta
 * column adds a walnut tint on top of that, so title and artist clear 4.5:1
 * against the brightest frame the field can produce in any palette preset.
 */

const COLLAPSE_DELAY_DESKTOP = 2_500;
const COLLAPSE_DELAY_TOUCH = 5_000;

export default function MoltenPlayer({
  tracks,
  startIndex = 0,
  config,
}: {
  tracks?: Track[];
  startIndex?: number;
  config?: MusicConfig;
}) {
  useMusicEngine(tracks, startIndex);

  /* The administrator's opening volume, applied only until a visitor sets their
     own — after that their choice is the one that survives. */
  const applyDefaultVolume = useAudio((s) => s.applyDefaultVolume);
  useEffect(() => {
    if (config) applyDefaultVolume(config.defaultVolume);
  }, [config, applyDefaultVolume]);

  // "Play on arrival", within what browsers actually permit. See the hook.
  useOpeningPlay(Boolean(config?.autoplay) && (tracks?.length ?? 0) > 0);

  /* ── Posture ─────────────────────────────────────────────────────────── */
  const dock = useAudio((s) => s.dock);
  const setDock = useAudio((s) => s.setDock);
  const collapse = useAudio((s) => s.collapse);

  /* ── Transport state. All of these change only on human action. ──────── */
  const isPlaying = useAudio((s) => s.isPlaying);
  const volume = useAudio((s) => s.volume);
  const muted = useAudio((s) => s.muted);
  const error = useAudio((s) => s.error);
  const queue = useAudio((s) => s.queue);
  const currentIndex = useAudio((s) => s.currentIndex);
  const invited = useAudio((s) => s.invited);
  const track = queue[currentIndex];

  const toggle = useAudio((s) => s.toggle);
  const next = useAudio((s) => s.next);
  const prev = useAudio((s) => s.prev);
  const seek = useAudio((s) => s.seek);
  const setVolume = useAudio((s) => s.setVolume);
  const toggleMute = useAudio((s) => s.toggleMute);
  const playAt = useAudio((s) => s.playAt);
  const dismissInvitation = useAudio((s) => s.dismissInvitation);

  /* The player yields to anything modal. It is furniture, not a priority. */
  const searchOpen = useUI((s) => s.searchOpen);
  const menuOpen = useUI((s) => s.menuOpen);
  const yielded = searchOpen || menuOpen;

  const fine = useMediaQuery("(hover: hover) and (pointer: fine)");

  /* ── Tier ────────────────────────────────────────────────────────────────
     Resolved in a lazy initialiser rather than in an effect, which saves the
     whole extra render pass a `useState` + `useEffect` pair would cost. Safe
     because this component is imported with `ssr: false` and therefore never
     renders on the server; the typeof guard is belt and braces. */
  const [tier, setTier] = useState<Tier>(() =>
    typeof window === "undefined" ? "still" : detectTier(),
  );

  /* ── Refs the render loop reads, and React never re-renders for. ─────── */
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const railFillRef = useRef<HTMLSpanElement | null>(null);
  const seekRef = useRef<HTMLInputElement | null>(null);
  const elapsedRef = useRef<HTMLSpanElement | null>(null);
  const remainRef = useRef<HTMLSpanElement | null>(null);
  const atelierRef = useRef<HTMLDivElement | null>(null);

  const openRef = useRef(0);
  const stateRef = useRef<MoltenState>({ playing: false, time: 0 });
  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  const pressRef = useRef(0);
  const bridgeRef = useRef<AudioBridge | null>(null);
  const scrubbingRef = useRef(false);
  const collapseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // The field eases toward this; writing it in an effect (not in render) keeps
  // the ref a post-commit fact rather than a mid-render guess.
  useEffect(() => {
    openRef.current = dock === "seal" ? 0 : 1;
  }, [dock]);

  /* Yielding pauses the loop; it must NOT feed `enabled`. A canvas hands out
     exactly one WebGL context for its lifetime, so rebuilding the field every
     time a drawer opens would hand back a dead context and drop the player to
     the CSS tier for good. */
  const pausedRef = useRef(false);

  const onUnavailable = useCallback(() => setTier("resin"), []);
  const wake = useMoltenField({
    canvasRef,
    enabled: tier === "molten",
    openRef,
    stateRef,
    pointerRef,
    pressRef,
    bridgeRef,
    pausedRef,
    onUnavailable,
  });

  useEffect(() => {
    pausedRef.current = yielded;
    if (!yielded) wake();
  }, [yielded, wake]);

  /* ── THE HOT PATH ────────────────────────────────────────────────────────
     Time flows from the provider (~4Hz) into the store; this subscription
     turns it into DOM writes without ever touching React. `--p` drives a
     scaleX on the rail, so the browser composites it rather than laying it
     out, and the clock text is rewritten only when the whole second changes. */
  useEffect(() => {
    const paint = (time: number, duration: number, playing: boolean) => {
      stateRef.current.time = time;
      stateRef.current.playing = playing;
      const ratio = duration > 0 ? Math.min(1, Math.max(0, time / duration)) : 0;
      railFillRef.current?.style.setProperty("--p", ratio.toFixed(4));
      // While a finger is on the rail the input owns its own value.
      if (seekRef.current && !scrubbingRef.current) {
        seekRef.current.value = String(Math.round(ratio * 1000));
        seekRef.current.setAttribute("aria-valuetext", seekValueText(time, duration));
      }
    };

    let lastSecond = -1;
    const unsub = useAudio.subscribe((s, prev) => {
      if (
        s.currentTime === prev.currentTime &&
        s.duration === prev.duration &&
        s.isPlaying === prev.isPlaying
      ) {
        return;
      }
      paint(s.currentTime, s.duration, s.isPlaying);
      const sec = Math.floor(s.currentTime);
      if (sec !== lastSecond) {
        lastSecond = sec;
        if (elapsedRef.current) elapsedRef.current.textContent = formatTime(s.currentTime);
        if (remainRef.current) remainRef.current.textContent = formatTime(s.duration);
      }
    });

    const s = useAudio.getState();
    paint(s.currentTime, s.duration, s.isPlaying);
    return unsub;
  }, []);

  /* ── The analyser follows the source, and is rebuilt when the source is ──
     replaced (a synth track has no element; it gets the phantom envelope). */
  useEffect(() => {
    bridgeRef.current?.destroy();
    bridgeRef.current = createAudioBridge(providerElement());
    return () => {
      bridgeRef.current?.destroy();
      bridgeRef.current = null;
    };
  }, [track?.id]);

  /* ── Posture transitions ─────────────────────────────────────────────── */
  const clearCollapse = useCallback(() => {
    if (collapseTimer.current) clearTimeout(collapseTimer.current);
    collapseTimer.current = null;
  }, []);

  const scheduleCollapse = useCallback(() => {
    clearCollapse();
    const delay = fine ? COLLAPSE_DELAY_DESKTOP : COLLAPSE_DELAY_TOUCH;
    collapseTimer.current = setTimeout(() => {
      // Never fold away underneath someone's keyboard focus or open queue.
      const root = rootRef.current;
      if (root?.contains(document.activeElement)) return;
      if (useAudio.getState().dock === "atelier") return;
      useAudio.getState().setDock("seal");
    }, delay);
  }, [fine, clearCollapse]);

  useEffect(() => clearCollapse, [clearCollapse]);

  const open = useCallback(
    (to: DockState = "dock") => {
      clearCollapse();
      wake();
      if (useAudio.getState().dock !== to) setDock(to);
    },
    [clearCollapse, wake, setDock],
  );

  /* ── Pointer: position for the field, and hover-to-open on fine pointers ─ */
  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const el = e.currentTarget.querySelector(".molten-vessel");
      if (el) {
        const r = el.getBoundingClientRect();
        pointerRef.current = {
          x: (e.clientX - r.left) / Math.max(1, r.width),
          y: 1 - (e.clientY - r.top) / Math.max(1, r.height), // uv origin is bottom-left
        };
      }
      wake();
    },
    [wake],
  );

  const onPointerEnter = useCallback(() => {
    if (fine) open("dock");
  }, [fine, open]);

  const onPointerLeave = useCallback(() => {
    pointerRef.current = null;
    if (fine) scheduleCollapse();
  }, [fine, scheduleCollapse]);

  const onPointerDown = useCallback(() => {
    pressRef.current = 1;
    wake();
  }, [wake]);

  /* ── Keyboard ────────────────────────────────────────────────────────── */
  const onKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        collapse();
      }
    },
    [collapse],
  );

  const onFocusCapture = useCallback(() => open("dock"), [open]);
  const onBlurCapture = useCallback(
    (e: React.FocusEvent<HTMLDivElement>) => {
      // relatedTarget is where focus went; null means it left the document.
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) scheduleCollapse();
    },
    [scheduleCollapse],
  );

  /* The queue sheet is modal on touch, where it covers the screen. On desktop
     it is a panel attached to the dock and must not trap. */
  const trapActive = dock === "atelier" && !fine;
  useFocusTrap(atelierRef, trapActive);

  /* ── Transport handlers ──────────────────────────────────────────────── */
  const onToggle = useCallback(() => {
    // iOS will not start an AudioContext outside a gesture; this is the gesture.
    bridgeRef.current?.resume();
    wake();
    dismissInvitation();
    // Pressing the seal both starts the music and opens the bar. On touch there
    // is no hover to open it with, and splitting this into two taps would mean
    // asking someone to aim at a 56px target twice to reach a volume control.
    open("dock");
    toggle();
  }, [toggle, wake, dismissInvitation, open]);

  const onSeekInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const { duration } = useAudio.getState();
      if (duration > 0) seek((Number(e.target.value) / 1000) * duration);
    },
    [seek],
  );

  const announcement = useMemo(
    () => (track ? `Now playing: ${track.title} by ${track.artist}` : ""),
    [track],
  );

  const MuteIcon = muted || volume === 0 ? PiSpeakerSimpleSlashFill : PiSpeakerHighFill;

  return (
    <div
      ref={rootRef}
      className="molten-root"
      data-dock={dock}
      data-yielded={yielded || undefined}
      data-tier={tier}
      role="region"
      aria-label="House sound"
      onPointerMove={onPointerMove}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      onFocusCapture={onFocusCapture}
      onBlurCapture={onBlurCapture}
    >
      {/* Track changes are announced politely and only when they settle —
          a burst of skips must not flood the buffer. */}
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      <div className="molten-shell">
        <MoltenSurface tier={tier} canvasRef={canvasRef} />

        <div className="molten-content">
          {/* The well: play/pause, and the only control visible when sealed. */}
          <button
            type="button"
            className="molten-well"
            onClick={onToggle}
            aria-pressed={isPlaying}
            aria-label={isPlaying ? "Pause" : "Play"}
          >
            {isPlaying ? <PiPauseFill aria-hidden /> : <PiPlayFill aria-hidden />}
          </button>

          <div className="molten-meta">
            <p className="molten-title" title={track?.title}>
              {error ? "Sound unavailable" : (track?.title ?? "Silence")}
            </p>
            <p className="molten-artist" title={track?.artist}>
              {error ? "The queue could not be played" : (track?.artist ?? "")}
            </p>

            <div className="molten-rail">
              <span ref={elapsedRef} className="molten-time">
                0:00
              </span>
              <span className="molten-rail-track">
                <span ref={railFillRef} className="molten-rail-fill" />
                <input
                  ref={seekRef}
                  type="range"
                  min={0}
                  max={1000}
                  defaultValue={0}
                  className="molten-rail-input"
                  aria-label="Seek"
                  /* aria-valuetext is written imperatively by the hot path, not
                     passed as a prop — React must not overwrite the live value
                     with a stale one on an unrelated re-render. */
                  onPointerDown={() => (scrubbingRef.current = true)}
                  onPointerUp={() => (scrubbingRef.current = false)}
                  onKeyDown={(e) => e.stopPropagation()}
                  onChange={onSeekInput}
                />
              </span>
              <span ref={remainRef} className="molten-time molten-time-end">
                0:00
              </span>
            </div>
          </div>

          <div className="molten-aside">
            <button
              type="button"
              className="molten-ctl"
              onClick={() => prev()}
              aria-label="Previous track"
            >
              <PiSkipBackFill aria-hidden />
            </button>
            <button
              type="button"
              className="molten-ctl"
              onClick={() => next()}
              aria-label="Next track"
            >
              <PiSkipForwardFill aria-hidden />
            </button>

            <div className="molten-volume">
              <button
                type="button"
                className="molten-ctl"
                onClick={toggleMute}
                aria-pressed={muted}
                aria-label={muted ? "Unmute" : "Mute"}
              >
                <MuteIcon aria-hidden />
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round((muted ? 0 : volume) * 100)}
                className="molten-volume-input"
                aria-label="Volume"
                aria-valuetext={volumeValueText(volume, muted)}
                onKeyDown={(e) => e.stopPropagation()}
                onChange={(e) => setVolume(Number(e.target.value) / 100)}
              />
            </div>

            <button
              type="button"
              className="molten-ctl molten-expand"
              onClick={() => setDock(dock === "atelier" ? "dock" : "atelier")}
              aria-expanded={dock === "atelier"}
              aria-controls="molten-atelier"
              aria-label={dock === "atelier" ? "Hide the queue" : "Show the queue"}
            >
              {dock === "atelier" ? <PiCaretDownBold aria-hidden /> : <PiCaretUpBold aria-hidden />}
            </button>
          </div>
        </div>
      </div>

      {/* The atelier: the queue. Rendered only when open so its rows are not
          in the tab order of a sealed player. */}
      {dock === "atelier" && (
        <div
          ref={atelierRef}
          id="molten-atelier"
          className="molten-atelier"
          role={trapActive ? "dialog" : undefined}
          aria-modal={trapActive || undefined}
          aria-label="Queue"
        >
          <p className="molten-atelier-head">The queue</p>
          <ul className="molten-queue">
            {queue.map((t, i) => (
              <li key={t.id}>
                <button
                  type="button"
                  className="molten-queue-row"
                  data-current={i === currentIndex || undefined}
                  onClick={() => {
                    bridgeRef.current?.resume();
                    playAt(i);
                  }}
                  aria-current={i === currentIndex ? "true" : undefined}
                >
                  <span className="molten-queue-title">{t.title}</span>
                  <span className="molten-queue-artist">{t.artist}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* The invitation. One line, once, dismissible — never a modal. */}
      {!invited && !isPlaying && dock === "seal" && (
        <button
          type="button"
          className="molten-invite"
          onClick={onToggle}
          onFocus={() => open("dock")}
        >
          Sound on
        </button>
      )}

    </div>
  );
}
