"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { usePrefersReducedMotion } from "@/hooks/useMediaQuery";
import { SITE } from "@/lib/constants";
import VideoBackground from "./VideoBackground";
import IntroLoader from "./IntroLoader";
import BrandLogo from "./BrandLogo";
import ShopButton from "./ShopButton";

const SESSION_KEY = "tc-intro-seen";

type Phase = "loading" | "landing" | "exiting";

interface LenisLike {
  stop: () => void;
  start: () => void;
}

/**
 * Cinematic fullscreen entry overlay.
 *
 * Renders once per browser session above the (already mounted) homepage and
 * fades away on "Let's Shop" — no navigation, no reload. Handles scroll lock,
 * Lenis pause, Escape-to-enter, reduced motion and a graceful loader → film
 * → site transition. An elegant black loader masks video buffering (so the raw
 * poster image is never shown). Server and first client render agree (always
 * the loader), so there's no hydration flash; returning visitors are dismissed
 * instantly.
 */
export default function CinematicIntro() {
  const reduced = usePrefersReducedMotion();
  const [show, setShow] = useState(true);
  const [phase, setPhase] = useState<Phase>("loading");
  const [progress, setProgress] = useState(0);
  const dismissed = useRef(false);

  const unlockScroll = useCallback(() => {
    document.documentElement.style.overflow = "";
    document.body.style.overflow = "";
    (window as unknown as { lenis?: LenisLike }).lenis?.start();
  }, []);

  // Decide on mount whether the intro should run at all (session-scoped).
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (sessionStorage.getItem(SESSION_KEY)) {
      // Already seen this session — dismiss instantly (external state sync).
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setShow(false);
      return;
    }
    // Lock scrolling while the film plays.
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    (window as unknown as { lenis?: LenisLike }).lenis?.stop();
    return unlockScroll;
  }, [unlockScroll]);

  // Animate the loader progress bar smoothly toward completion.
  useEffect(() => {
    if (phase !== "loading") return;
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      // Ease toward ~92% over ~2s; the final jump happens when the film is ready.
      const elapsed = (t - start) / 2000;
      setProgress(Math.min(0.92, 1 - Math.pow(1 - Math.min(elapsed, 1), 3)));
      if (elapsed < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  const handleReady = useCallback(() => {
    setProgress(1);
    setPhase((p) => (p === "loading" ? "landing" : p));
  }, []);

  const handleEnter = useCallback(() => {
    if (dismissed.current) return;
    dismissed.current = true;
    sessionStorage.setItem(SESSION_KEY, "1");
    // Let the background (Vanta) know it can begin rendering now.
    window.dispatchEvent(new Event("tc-intro-done"));
    setPhase("exiting");
    // Let content/darken animate, then unmount → reveals the live homepage.
    window.setTimeout(() => {
      unlockScroll();
      setShow(false);
    }, reduced ? 120 : 320);
  }, [reduced, unlockScroll]);

  // Escape enters the site (accessibility).
  useEffect(() => {
    if (!show) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && phase === "landing") handleEnter();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [show, phase, handleEnter]);

  const ease = [0.16, 1, 0.3, 1] as const;

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="cinematic-intro"
          role="dialog"
          aria-modal="true"
          aria-label={`${SITE.name} — enter the experience`}
          initial={{ opacity: 1 }}
          exit={{
            opacity: 0,
            scale: reduced ? 1 : 1.04,
            filter: reduced ? "blur(0px)" : "blur(10px)",
          }}
          transition={{ duration: reduced ? 0.4 : 0.9, ease }}
          className="fixed inset-0 z-[200] flex items-center justify-center overflow-hidden bg-black"
        >
          {/* Cinematic video */}
          <VideoBackground onReady={handleReady} />

          {/* Readability overlay (rgba(0,0,0,.35)) */}
          <div className="absolute inset-0 bg-black/35" />

          {/* Soft vignette edges */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(120% 100% at 50% 50%, transparent 45%, rgba(0,0,0,0.55) 100%)",
            }}
          />

          {/* Film grain (static — no per-frame animation to keep the intro smooth) */}
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.07] mix-blend-overlay"
            style={{
              backgroundImage:
                "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
            }}
          />

          {/* Darken sweep during exit */}
          <motion.div
            className="pointer-events-none absolute inset-0 bg-black"
            initial={{ opacity: 0 }}
            animate={{ opacity: phase === "exiting" ? 0.55 : 0 }}
            transition={{ duration: 0.4, ease }}
          />

          {/* Center content */}
          <AnimatePresence>
            {phase !== "loading" && (
              <motion.div
                key="intro-content"
                initial={{ opacity: 0 }}
                animate={{ opacity: phase === "exiting" ? 0 : 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.6, ease }}
                className="relative z-20 flex flex-col items-center px-6 text-center"
              >
                <motion.div
                  initial={{ opacity: 0, y: 24, filter: "blur(8px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  transition={{ duration: 1.1, ease, delay: 0.15 }}
                >
                  <BrandLogo size="lg" />
                </motion.div>

                <motion.p
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 1, ease, delay: 0.55 }}
                  className="mt-7 max-w-md font-display text-lg italic text-white/80 md:text-xl"
                >
                  A film in cloth — where quiet luxury meets loud presence.
                </motion.p>

                <motion.div
                  initial={{ opacity: 0, y: 22 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 1, ease, delay: 0.85 }}
                  className="mt-12"
                >
                  <ShopButton onEnter={handleEnter} />
                </motion.div>

                <motion.span
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 1, delay: 1.3 }}
                  className="mt-8 font-sans-luxe text-[9px] uppercase tracking-[0.4em] text-white/40"
                >
                  Press Esc or click to enter
                </motion.span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Loading screen (on top until the film is ready) */}
          <AnimatePresence>
            {phase === "loading" && <IntroLoader progress={progress} />}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
