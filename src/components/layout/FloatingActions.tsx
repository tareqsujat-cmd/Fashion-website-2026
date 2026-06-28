"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { FiArrowUp, FiMessageCircle, FiVolume2, FiVolumeX } from "react-icons/fi";
import { useUI } from "@/store/useStore";

/**
 * Bottom-right floating dock: scroll-to-top (on scroll), ambient audio toggle
 * (off by default), and a contact shortcut. The audio uses a generated, very
 * quiet sine pad via the Web Audio API so there is no external asset to ship.
 */
export default function FloatingActions() {
  const [showTop, setShowTop] = useState(false);
  const audioOn = useUI((s) => s.audioOn);
  const toggleAudio = useUI((s) => s.toggleAudio);

  const ctxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 600);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!audioOn) {
      gainRef.current?.gain.setTargetAtTime(0, ctxRef.current?.currentTime ?? 0, 0.4);
      return;
    }
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = ctxRef.current ?? new AC();
    ctxRef.current = ctx;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(ctx.destination);
    gainRef.current = gain;

    const freqs = [110, 164.81, 220];
    const oscs = freqs.map((f) => {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = f;
      o.connect(gain);
      o.start();
      return o;
    });
    gain.gain.setTargetAtTime(0.02, ctx.currentTime, 0.8);

    return () => {
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
      setTimeout(() => oscs.forEach((o) => o.stop()), 400);
    };
  }, [audioOn]);

  const toTop = () => {
    const lenis = (window as unknown as { lenis?: { scrollTo: (n: number) => void } })
      .lenis;
    if (lenis) lenis.scrollTo(0);
    else window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="fixed bottom-5 right-5 z-[80] flex flex-col items-end gap-3">
      <AnimatePresence>
        {showTop && (
          <motion.button
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            onClick={toTop}
            aria-label="Back to top"
            data-cursor=""
            className="grid h-11 w-11 place-items-center rounded-full glass text-cream transition-colors hover:text-gold"
          >
            <FiArrowUp size={18} />
          </motion.button>
        )}
      </AnimatePresence>

      <button
        onClick={toggleAudio}
        aria-label={audioOn ? "Mute ambience" : "Play ambience"}
        data-cursor=""
        className="grid h-11 w-11 place-items-center rounded-full glass text-cream transition-colors hover:text-gold"
      >
        {audioOn ? <FiVolume2 size={18} /> : <FiVolumeX size={18} />}
      </button>

      <Link
        href="/contact"
        data-cursor="Contact"
        aria-label="Contact concierge"
        className="grid h-13 w-13 place-items-center rounded-full bg-gold text-noir shadow-[0_10px_30px_-8px_rgba(200,169,106,0.6)] transition-transform hover:scale-110"
      >
        <FiMessageCircle size={20} />
      </Link>
    </div>
  );
}
