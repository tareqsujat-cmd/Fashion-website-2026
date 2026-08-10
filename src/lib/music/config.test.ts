import { describe, expect, it } from "vitest";
import { DEFAULT_MUSIC, resolveQueue, sanitizeMusic } from "./config";
import { readName } from "./naming";
import type { Track } from "./types";

const track = (id: string): Track => ({
  id,
  title: id,
  artist: "House",
  provider: "local",
  src: `/music/${id}.mp3`,
});

const LIB = [track("a"), track("b"), track("c")];

describe("sanitizeMusic", () => {
  it("falls back to the house default for junk", () => {
    expect(sanitizeMusic(null)).toEqual(DEFAULT_MUSIC);
    expect(sanitizeMusic("nope")).toEqual(DEFAULT_MUSIC);
    expect(sanitizeMusic(42)).toEqual(DEFAULT_MUSIC);
  });

  it("clamps volume into range", () => {
    expect(sanitizeMusic({ defaultVolume: 5 }).defaultVolume).toBe(1);
    expect(sanitizeMusic({ defaultVolume: -2 }).defaultVolume).toBe(0);
    expect(sanitizeMusic({ defaultVolume: Number.NaN }).defaultVolume).toBe(0.6);
  });

  it("defaults autoplay OFF and enabled ON", () => {
    // Autoplay must be opt-in: an absent field can never turn sound on.
    expect(sanitizeMusic({}).autoplay).toBe(false);
    expect(sanitizeMusic({ autoplay: "yes" as never }).autoplay).toBe(false);
    expect(sanitizeMusic({}).enabled).toBe(true);
  });

  it("drops non-strings and duplicates from the playlist", () => {
    const clean = sanitizeMusic({ playlist: ["a", "a", "b", 7, null, ""] as never });
    expect(clean.playlist).toEqual(["a", "b"]);
  });

  it("treats an empty opening track as none", () => {
    expect(sanitizeMusic({ openingTrackId: "" }).openingTrackId).toBeNull();
    expect(sanitizeMusic({ openingTrackId: "b" }).openingTrackId).toBe("b");
  });
});

describe("resolveQueue", () => {
  it("plays the whole library, in order, when nothing is published", () => {
    const { queue, startIndex } = resolveQueue(LIB, DEFAULT_MUSIC);
    expect(queue.map((t) => t.id)).toEqual(["a", "b", "c"]);
    expect(startIndex).toBe(0);
  });

  it("honours the published running order", () => {
    const { queue } = resolveQueue(LIB, { ...DEFAULT_MUSIC, playlist: ["c", "a"] });
    expect(queue.map((t) => t.id)).toEqual(["c", "a"]);
  });

  it("opens on the chosen track", () => {
    const { startIndex } = resolveQueue(LIB, {
      ...DEFAULT_MUSIC,
      playlist: ["c", "a", "b"],
      openingTrackId: "b",
    });
    expect(startIndex).toBe(2);
  });

  it("drops ids whose files have gone", () => {
    const { queue } = resolveQueue(LIB, { ...DEFAULT_MUSIC, playlist: ["a", "ghost", "c"] });
    expect(queue.map((t) => t.id)).toEqual(["a", "c"]);
  });

  it("falls back to the library rather than to silence", () => {
    // Every published id renamed away: play something, not nothing.
    const { queue } = resolveQueue(LIB, { ...DEFAULT_MUSIC, playlist: ["gone", "also-gone"] });
    expect(queue.map((t) => t.id)).toEqual(["a", "b", "c"]);
  });

  it("opens at the top when the chosen track has gone", () => {
    const { startIndex } = resolveQueue(LIB, { ...DEFAULT_MUSIC, openingTrackId: "ghost" });
    expect(startIndex).toBe(0);
  });

  it("survives an empty library", () => {
    const { queue, startIndex } = resolveQueue([], DEFAULT_MUSIC);
    expect(queue).toEqual([]);
    expect(startIndex).toBe(0);
  });
});

describe("filename parsing", () => {
  it("splits Artist - Title", () => {
    expect(readName("Sabrina Claudio - Belong To You.mp3")).toEqual({
      artist: "Sabrina Claudio",
      title: "Belong To You",
    });
  });

  it("keeps a suffix after the first dash", () => {
    expect(readName("Artist - Title - Live.mp3")).toEqual({
      artist: "Artist",
      title: "Title - Live",
    });
  });

  it("strips a leading track number without eating the title", () => {
    expect(readName("01 - Aurora.mp3")).toEqual({ artist: "Tareq & Co", title: "Aurora" });
    expect(readName("02 Gold Hour.mp3")).toEqual({ artist: "Tareq & Co", title: "Gold Hour" });
  });

  it("tidies underscores", () => {
    expect(readName("golden_hour.mp3")).toEqual({ artist: "Tareq & Co", title: "golden hour" });
  });

  it("falls back to the house name when there is no artist", () => {
    expect(readName("Aurora.wav")).toEqual({ artist: "Tareq & Co", title: "Aurora" });
  });

  it("strips a downloader's trailing source id", () => {
    expect(readName("Jennifer Lopez On The Floor Instrumental [RAInVnZl0_Y].mp3")).toEqual({
      artist: "Tareq & Co",
      title: "Jennifer Lopez On The Floor Instrumental",
    });
    expect(readName("Artist - Title [dQw4w9WgXcQ].mp3")).toEqual({
      artist: "Artist",
      title: "Title",
    });
  });

  it("keeps brackets that are part of the name", () => {
    // Short tags are meaningful; only long id-shaped groups are noise.
    expect(readName("Artist - Title [Live].mp3").title).toBe("Title [Live]");
    // A mid-title bracket is never touched.
    expect(readName("Artist - Title [Remix] extended.mp3").title).toBe("Title [Remix] extended");
  });

  it("leaves real punctuation in a title alone", () => {
    expect(readName("Sabrina Carpenter - Espresso (Official Instrumental).mp3")).toEqual({
      artist: "Sabrina Carpenter",
      title: "Espresso (Official Instrumental)",
    });
  });
});
