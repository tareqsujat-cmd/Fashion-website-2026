const HOUSE = "Tareq & Co";

/**
 * Turn a filename into something worth putting on screen.
 *
 *   `Artist - Title.mp3`   → artist "Artist",     title "Title"
 *   `01 - Title.mp3`       → artist "Tareq & Co", title "Title"
 *   `golden_hour.mp3`      → artist "Tareq & Co", title "golden hour"
 *
 * Pure and framework-free so both the library reader and its tests can use it
 * without dragging `node:fs` along.
 */
export function readName(file: string): { title: string; artist: string } {
  const base = file
    .replace(/\.[^.]+$/, "")
    /* Downloaders append the source's id in square brackets
       (`… [RAInVnZl0_Y]`). It is machine noise, never part of a title, and
       putting it on screen in a boutique would look like a mistake. Only a
       TRAILING bracket group is stripped, so a real `[Live]` mid-title and a
       name that is entirely bracketed both survive. */
    .replace(/\s*\[[^\]]{6,}\]\s*$/, "");
  // A leading track number is ordering metadata, not part of the title.
  const withoutIndex = base.replace(/^\s*\d{1,3}[\s._-]+/, "");
  const tidy = (s: string) => s.replace(/_+/g, " ").replace(/\s+/g, " ").trim();

  // Split on the FIRST " - " only, so "Artist - Title - Live" keeps its suffix.
  const dash = withoutIndex.indexOf(" - ");
  if (dash > 0) {
    const artist = tidy(withoutIndex.slice(0, dash));
    const title = tidy(withoutIndex.slice(dash + 3));
    if (artist && title) return { title, artist };
  }
  const title = tidy(withoutIndex);
  return { title: title || file, artist: HOUSE };
}
