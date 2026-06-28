"use client";

import { useEffect, useState } from "react";

/** Avoids hydration mismatches for client-only state (e.g. persisted stores). */
export function useMounted(): boolean {
  const [mounted, setMounted] = useState(false);
  // Intentional one-shot mount flag to gate hydration-sensitive UI.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMounted(true), []);
  return mounted;
}
