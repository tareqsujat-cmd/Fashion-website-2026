"use client";

import dynamic from "next/dynamic";

/**
 * Non-critical global chrome, split out of the initial hydration bundle.
 *
 * These widgets render nothing visible on first paint — the audio dock hides
 * until mounted, and the two overlays only appear on user action — so loading
 * their JS (the ~1.4k-line music engine included) as separate client chunks
 * *after* hydration measurably trims the critical bundle on every route with no
 * visual or behavioural change. `ssr: false` is safe because each is already a
 * client-only component that contributes no server markup.
 */
const AudioPlayer = dynamic(() => import("@/components/audio/AudioPlayer"), {
  ssr: false,
});
const QuickView = dynamic(() => import("@/components/ui/QuickView"), {
  ssr: false,
});
const SearchOverlay = dynamic(() => import("@/components/layout/SearchOverlay"), {
  ssr: false,
});

export default function DeferredWidgets() {
  return (
    <>
      <SearchOverlay />
      <QuickView />
      <AudioPlayer />
    </>
  );
}
