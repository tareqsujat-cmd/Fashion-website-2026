"use client";

import { useMemo, useState, useTransition } from "react";
import {
  PiArrowDownBold,
  PiArrowUpBold,
  PiCheckCircleFill,
  PiMinusBold,
  PiPlusBold,
} from "react-icons/pi";
import { Card, CardTitle } from "@/components/dash";
import { DEFAULT_MUSIC, type MusicConfig } from "@/lib/music/config";
import type { Track } from "@/lib/music/types";
import { publishMusic, resetMusic } from "./actions";

/**
 * The house sound, as a control surface.
 *
 * Two columns: the running order on the left (ordered, reorderable, with the
 * opening track marked) and everything else in the library on the right. Moving
 * a song between them is what "add to" and "remove from" the playlist mean —
 * nothing here ever touches a file on disk, so a removal is always reversible.
 *
 * Reordering is buttons, not drag-and-drop. Drag reorder is unusable with a
 * keyboard and hostile with a screen reader, and this list is short enough that
 * two arrows are genuinely faster anyway.
 */
export default function MusicEditor({
  initial,
  library,
}: {
  initial: MusicConfig;
  library: Track[];
}) {
  const [config, setConfig] = useState<MusicConfig>(initial);
  const [state, setState] = useState<{ error?: string; success?: string }>({});
  const [pending, startTransition] = useTransition();

  const byId = useMemo(() => new Map(library.map((t) => [t.id, t])), [library]);

  /* An empty stored playlist means "the whole library, in filename order".
     The editor materialises that into a real list so the first drag of a song
     out of it does not silently promote every other song. */
  const order = useMemo(
    () =>
      (config.playlist.length ? config.playlist : library.map((t) => t.id)).filter((id) =>
        byId.has(id),
      ),
    [config.playlist, library, byId],
  );

  const available = useMemo(
    () => library.filter((t) => !order.includes(t.id)),
    [library, order],
  );

  const update = (next: Partial<MusicConfig>) => {
    setConfig((c) => ({ ...c, ...next }));
    setState({});
  };

  const setOrder = (ids: string[]) => {
    // The opening track must always be in the running order; if it was just
    // removed, the order simply opens at its first song again.
    const opening = config.openingTrackId && ids.includes(config.openingTrackId)
      ? config.openingTrackId
      : null;
    update({ playlist: ids, openingTrackId: opening });
  };

  const move = (index: number, delta: number) => {
    const next = [...order];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setOrder(next);
  };

  const publish = () => {
    startTransition(async () => {
      // Persist the materialised order, so what the admin sees listed is
      // exactly what the storefront will play.
      const res = await publishMusic({ ...config, playlist: order });
      setState(res);
      if (res.success) setConfig((c) => ({ ...c, playlist: order }));
    });
  };

  const reset = () => {
    startTransition(async () => {
      const res = await resetMusic();
      setState(res);
      if (res.success) setConfig(DEFAULT_MUSIC);
    });
  };

  if (library.length === 0) {
    return (
      <Card className="mt-8">
        <CardTitle>No music yet</CardTitle>
        <p className="mt-3 text-sm text-mist">
          Drop audio files into <code className="text-gold-soft">public/music/</code> and redeploy.
          They appear here automatically, in filename order.
        </p>
        <p className="mt-3 text-sm text-mist">
          Name them <code className="text-gold-soft">Artist - Title.mp3</code> and the player shows
          both. A leading number (<code className="text-gold-soft">01 - …</code>) sets the order and
          is not displayed.
        </p>
        <p className="mt-3 text-xs text-ash">
          Only add music you own or are licensed to stream publicly.
        </p>
      </Card>
    );
  }

  return (
    <div className="mt-8 space-y-6">
      <Card>
        <CardTitle>How the house opens</CardTitle>
        <div className="mt-5 grid gap-6 md:grid-cols-3">
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={config.enabled}
              onChange={(e) => update({ enabled: e.target.checked })}
              className="mt-1 size-4 accent-[var(--color-gold)]"
            />
            <span>
              <span className="block text-sm text-cream">Show the player</span>
              <span className="block text-xs text-ash">
                Off removes it from every storefront page.
              </span>
            </span>
          </label>

          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={config.autoplay}
              onChange={(e) => update({ autoplay: e.target.checked })}
              className="mt-1 size-4 accent-[var(--color-gold)]"
            />
            <span>
              <span className="block text-sm text-cream">Start on arrival</span>
              <span className="block text-xs text-ash">
                Tries to play immediately. Browsers block sound before a visitor
                interacts, so it starts on their first click or scroll instead.
              </span>
            </span>
          </label>

          <label className="block">
            <span className="block text-sm text-cream">
              Opening volume — {Math.round(config.defaultVolume * 100)}%
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(config.defaultVolume * 100)}
              onChange={(e) => update({ defaultVolume: Number(e.target.value) / 100 })}
              className="mt-3 w-full accent-[var(--color-gold)]"
              aria-label="Opening volume"
            />
            <span className="block text-xs text-ash">
              Applies on a visitor&rsquo;s first visit; after that their own setting wins.
            </span>
          </label>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardTitle>The running order — {order.length}</CardTitle>
          <p className="mt-2 text-xs text-ash">
            Plays top to bottom. Select one to be the song the house opens with.
          </p>

          {order.length === 0 ? (
            <p className="mt-6 text-sm text-mist">
              Nothing selected — add songs from the library and the storefront will play them
              in this order.
            </p>
          ) : (
            <ol className="mt-5 space-y-1">
              {order.map((id, i) => {
                const track = byId.get(id)!;
                const opens = config.openingTrackId ? config.openingTrackId === id : i === 0;
                return (
                  <li
                    key={id}
                    className="dash-divide flex items-center gap-2 border-b py-2 last:border-b-0"
                  >
                    <span className="dash-num w-6 shrink-0 text-xs text-ash">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-cream">{track.title}</span>
                      <span className="block truncate text-xs text-ash">{track.artist}</span>
                    </span>

                    <button
                      type="button"
                      onClick={() => update({ openingTrackId: id })}
                      aria-pressed={opens}
                      title="Open the house with this song"
                      className={`rounded-full p-1.5 transition-colors ${
                        opens ? "text-gold" : "text-slate hover:text-mist"
                      }`}
                    >
                      <PiCheckCircleFill aria-hidden />
                      <span className="sr-only">
                        {opens ? `${track.title} opens the house` : `Open the house with ${track.title}`}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => move(i, -1)}
                      disabled={i === 0}
                      className="rounded-full p-1.5 text-mist transition-colors hover:text-cream disabled:opacity-25"
                      aria-label={`Move ${track.title} up`}
                    >
                      <PiArrowUpBold aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => move(i, 1)}
                      disabled={i === order.length - 1}
                      className="rounded-full p-1.5 text-mist transition-colors hover:text-cream disabled:opacity-25"
                      aria-label={`Move ${track.title} down`}
                    >
                      <PiArrowDownBold aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrder(order.filter((x) => x !== id))}
                      className="rounded-full p-1.5 text-mist transition-colors hover:text-bordeaux-soft"
                      aria-label={`Remove ${track.title} from the playlist`}
                    >
                      <PiMinusBold aria-hidden />
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </Card>

        <Card>
          <CardTitle>In the library — {available.length}</CardTitle>
          <p className="mt-2 text-xs text-ash">
            Files in <code className="text-gold-soft">public/music/</code> that are not in the
            running order. Removing a song here never deletes the file.
          </p>

          {available.length === 0 ? (
            <p className="mt-6 text-sm text-mist">Every song is in the running order.</p>
          ) : (
            <ul className="mt-5 space-y-1">
              {available.map((track) => (
                <li
                  key={track.id}
                  className="dash-divide flex items-center gap-2 border-b py-2 last:border-b-0"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-cream">{track.title}</span>
                    <span className="block truncate text-xs text-ash">{track.artist}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setOrder([...order, track.id])}
                    className="rounded-full p-1.5 text-mist transition-colors hover:text-gold"
                    aria-label={`Add ${track.title} to the playlist`}
                  >
                    <PiPlusBold aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={publish}
            disabled={pending}
            className="rounded-full bg-gold px-6 py-2.5 font-sans-luxe text-xs uppercase tracking-wide-luxe text-navy-deep transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {pending ? "Publishing…" : "Publish"}
          </button>
          <button
            type="button"
            onClick={reset}
            disabled={pending}
            className="font-sans-luxe text-xs uppercase tracking-wide-luxe text-mist transition-colors hover:text-cream disabled:opacity-50"
          >
            Reset to default
          </button>

          <span aria-live="polite" className="text-sm">
            {state.error && <span className="text-bordeaux-soft">{state.error}</span>}
            {state.success && <span className="text-gold-soft">{state.success}</span>}
          </span>
        </div>
        <p className="mt-3 text-xs text-ash">
          Customers hear nothing new until you publish.
        </p>
      </Card>
    </div>
  );
}
