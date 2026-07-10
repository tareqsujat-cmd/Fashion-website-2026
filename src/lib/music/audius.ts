import type { Track } from "./types";
import { makeCover } from "./cover";

/**
 * Audius — free, open music streaming via the official public API (audius.co).
 *
 * Fetches real tracks live from the web (nothing hosted, no files) and maps them
 * to plain streamable URLs the audio element plays. This is the API's intended
 * use (third-party players); licensing sits with the Audius platform + the
 * uploading artist, the same basis as an official Spotify/SoundCloud embed.
 *
 * No API key required. If Audius is unreachable, callers keep their fallback.
 */

const APP = "tareq-and-co"; // required app_name identifier
// Change for a calmer palette: "Ambient" · "Lo-Fi" · "Downtempo" · "Deep House".
const GENRE = "Electronic";

const FALLBACK_HOSTS = [
  "https://discoveryprovider.audius.co",
  "https://discoveryprovider2.audius.co",
  "https://discoveryprovider3.audius.co",
];

interface AudiusArtwork {
  "150x150"?: string;
  "480x480"?: string;
  "1000x1000"?: string;
}
interface AudiusTrack {
  id: string;
  title: string;
  duration: number;
  is_streamable?: boolean;
  user?: { name?: string };
  artwork?: AudiusArtwork | null;
}

/** Pick a healthy discovery node (falls back to a known host). */
async function resolveHost(): Promise<string> {
  try {
    const res = await fetch("https://api.audius.co", { cache: "no-store" });
    const json = (await res.json()) as { data?: string[] };
    const hosts = json?.data ?? [];
    if (hosts.length) return hosts[Math.floor(Math.random() * hosts.length)];
  } catch {
    /* fall through to a hard-coded node */
  }
  return FALLBACK_HOSTS[Math.floor(Math.random() * FALLBACK_HOSTS.length)];
}

/** Fetch a set of streamable tracks and map them to the player's Track shape. */
export async function fetchAudiusTracks(limit = 15): Promise<Track[]> {
  const host = await resolveHost();
  const url = `${host}/v1/tracks/trending?genre=${encodeURIComponent(GENRE)}&limit=${limit}&app_name=${APP}`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`Audius trending failed (${res.status})`);
  const json = (await res.json()) as { data?: AudiusTrack[] };
  const data = json?.data ?? [];

  return data
    .filter((t) => t.is_streamable !== false && t.duration > 30)
    .slice(0, limit)
    .map((t) => ({
      id: `audius-${t.id}`,
      title: t.title || "Untitled",
      artist: t.user?.name || "Audius Artist",
      artwork: t.artwork?.["480x480"] || t.artwork?.["150x150"] || makeCover("#22e0e6"),
      provider: "local" as const, // an Audius stream URL is just an audio URL
      src: `${host}/v1/tracks/${t.id}/stream?app_name=${APP}`,
    }));
}
