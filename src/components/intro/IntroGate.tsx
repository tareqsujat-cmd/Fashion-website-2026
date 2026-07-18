"use client";

import { usePathname } from "next/navigation";
import CinematicIntro from "./CinematicIntro";

/**
 * Mounts the intro film everywhere except the dashboards.
 *
 * This replaces StorefrontShell, which did the same routing decision but also
 * carried the navbar, footer, announcement bar, mobile menu, cart drawer,
 * floating actions, custom cursor, scroll progress and smooth-scroll provider —
 * all of it deleted. The routing rule is the only part worth keeping: /admin and
 * /account are task surfaces, and a full-screen film in front of an order table
 * is not a brand moment, it is an obstacle.
 */
export default function IntroGate() {
  const pathname = usePathname();
  if (pathname?.startsWith("/admin") || pathname?.startsWith("/account")) return null;
  return <CinematicIntro />;
}
