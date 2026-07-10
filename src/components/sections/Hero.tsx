"use client";

import Image from "next/image";
import { useRef } from "react";
import { motion, useScroll, useTransform, useMotionValue, useSpring } from "motion/react";
import { FiArrowDown } from "react-icons/fi";
import Button from "@/components/ui/Button";
import { img } from "@/lib/utils";
import { SITE } from "@/lib/constants";
import { useHasFinePointer } from "@/hooks/useMediaQuery";

/**
 * Homepage hero — designed to read as an editorial composition floating within
 * the Vanta cloud atmosphere. The clouds remain visible around and behind the
 * content; a soft radial scrim keeps the headline legible where the clouds are
 * bright, and the CTA/stats sit in a lightly-suspended glass panel.
 */
export default function Hero() {
  const ref = useRef<HTMLElement>(null);
  const fine = useHasFinePointer();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"],
  });

  const yImg = useTransform(scrollYProgress, [0, 1], [0, 140]);
  const yText = useTransform(scrollYProgress, [0, 1], [0, -80]);
  const opacity = useTransform(scrollYProgress, [0, 0.7], [1, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], [1, 1.15]);

  // Mouse parallax
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 60, damping: 20 });
  const sy = useSpring(my, { stiffness: 60, damping: 20 });

  const onMouse = (e: React.MouseEvent) => {
    if (!fine) return;
    const { innerWidth, innerHeight } = window;
    mx.set((e.clientX / innerWidth - 0.5) * 2);
    my.set((e.clientY / innerHeight - 0.5) * 2);
  };

  // Pre-computed parallax offsets (hooks must run unconditionally, in order).
  const imgX = useTransform(sx, (v) => v * -20);
  const imgY = useTransform(sy, (v) => v * -20);
  const copyX = useTransform(sx, (v) => v * 10);
  const card1X = useTransform(sx, (v) => v * 40);
  const card1Y = useTransform(sy, (v) => v * 35);
  const card2X = useTransform(sx, (v) => v * -45);
  const card2Y = useTransform(sy, (v) => v * -30);
  const ringX = useTransform(sx, (v) => v * 60);
  const ringY = useTransform(sy, (v) => v * 60);

  return (
    <section
      ref={ref}
      onMouseMove={onMouse}
      className="relative flex min-h-[92vh] items-center overflow-hidden"
    >
      <div className="container-luxe relative z-10 grid grid-cols-1 items-center gap-10 py-20 lg:grid-cols-12 lg:py-16">
        {/* Left copy */}
        <motion.div
          style={{ y: yText, x: copyX, opacity }}
          className="relative lg:col-span-6"
        >
          {/* Soft readability scrim — keeps text crisp over bright clouds while
              still letting the atmosphere show through at the edges. */}
          <div
            aria-hidden
            className="pointer-events-none absolute -inset-x-8 -inset-y-10 -z-10"
            style={{
              background:
                "radial-gradient(62% 58% at 30% 42%, rgba(6,8,12,0.5) 0%, rgba(6,8,12,0.2) 48%, rgba(6,8,12,0) 78%)",
              filter: "blur(8px)",
            }}
          />

          <motion.span
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.8 }}
            className="flex items-center gap-3 font-sans-luxe text-[11px] uppercase tracking-luxe text-gold"
          >
            <span className="h-px w-10 bg-gold/60" />
            Autumn / Winter — The Atelier Collection
          </motion.span>

          <h1 className="mt-6 font-display leading-[0.92] text-cream text-[clamp(3.1rem,10.5vw,8.5rem)]">
            <Line delay={0.5}>Quiet</Line>
            <Line delay={0.62}>
              <span className="text-gold-gradient">Luxury,</span>
            </Line>
            <Line delay={0.74}>Loud Presence</Line>
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1, duration: 0.8 }}
            className="mt-8 max-w-md text-pretty font-body leading-relaxed text-fog text-[clamp(0.95rem,1.6vw,1.05rem)]"
          >
            {SITE.name} crafts editorial-grade outerwear, tailoring and
            accessories — designed in Dhaka, made to be worn for a lifetime.
          </motion.p>

          {/* Glass control panel — CTAs + credentials, lightly suspended */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1.15, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
            className="mt-10 w-fit max-w-full rounded-[1.75rem] glass p-5 shadow-luxe"
          >
            <div className="flex flex-wrap items-center gap-3">
              <Button href="/shop" variant="solid" size="lg">
                Explore Collection
              </Button>
              <Button href="/lookbook" variant="outline" size="lg">
                View Lookbook
              </Button>
            </div>

            <div className="mt-5 flex flex-wrap gap-x-8 gap-y-3 border-t border-white/10 pt-5">
              {[
                { n: "150+", l: "Artisan Pieces" },
                { n: "40", l: "Countries Shipped" },
                { n: "98%", l: "Five-Star Reviews" },
              ].map((s) => (
                <div key={s.l}>
                  <p className="font-display text-2xl text-cream">{s.n}</p>
                  <p className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
                    {s.l}
                  </p>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>

        {/* Right visual */}
        <div className="relative lg:col-span-6 lg:col-start-7">
          {/* Ambient glow so the campaign image reads as suspended in the clouds */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10 mx-auto max-w-md"
            style={{
              background:
                "radial-gradient(60% 55% at 50% 45%, rgba(120,150,200,0.18), transparent 70%)",
              filter: "blur(40px)",
            }}
          />

          <motion.div
            style={{ x: imgX, y: imgY }}
            className="relative mx-auto aspect-[3/4] w-full max-w-md overflow-hidden rounded-[2rem] ring-1 ring-white/10 shadow-luxe"
          >
            <motion.div style={{ y: yImg, scale }} className="absolute inset-0">
              <Image
                src={img("hero-main", 900, 1200)}
                alt="Tareq and Co editorial campaign"
                fill
                priority
                sizes="(max-width:1024px) 90vw, 40vw"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-noir/40 to-transparent" />
            </motion.div>
          </motion.div>

          {/* Floating glass card — top (parallax on wrapper, gentle float within) */}
          <motion.div
            style={{ x: card1X, y: card1Y }}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 1.2, duration: 0.8 }}
            className="absolute -left-2 top-10 lg:-left-8"
          >
            <div className="flex animate-[float-slow_8s_ease-in-out_infinite] items-center gap-3 rounded-2xl glass px-4 py-3">
              <div className="relative h-12 w-10 overflow-hidden rounded-lg">
                <Image src={img("aria-wool-wrap-coat-0", 120, 150)} alt="" fill className="object-cover" />
              </div>
              <div>
                <p className="font-display text-sm text-cream">Aria Wrap Coat</p>
                <p className="font-sans-luxe text-[10px] tracking-wide-luxe text-gold">
                  Bestseller
                </p>
              </div>
            </div>
          </motion.div>

          {/* Floating glass card — bottom */}
          <motion.div
            style={{ x: card2X, y: card2Y }}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 1.45, duration: 0.8 }}
            className="absolute -right-2 bottom-12 lg:-right-6"
          >
            <div className="animate-[float-slow_10s_ease-in-out_infinite] rounded-2xl glass px-5 py-4">
              <p className="font-display text-3xl text-cream">4.9★</p>
              <p className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-fog">
                Rated by 2,400+ clients
              </p>
            </div>
          </motion.div>

          {/* Decorative ring */}
          <motion.div
            style={{ x: ringX, y: ringY }}
            className="pointer-events-none absolute -bottom-10 left-1/4 h-28 w-28 rounded-full border border-gold/30 animate-[spin_18s_linear_infinite]"
          >
            <span className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-gold" />
          </motion.div>
        </div>
      </div>

      {/* Scroll indicator */}
      <motion.div
        style={{ opacity }}
        className="absolute bottom-8 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center gap-2"
      >
        <span className="font-sans-luxe text-[9px] uppercase tracking-luxe text-mist">
          Scroll
        </span>
        <motion.div
          animate={{ y: [0, 8, 0] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
          className="text-gold"
        >
          <FiArrowDown />
        </motion.div>
      </motion.div>
    </section>
  );
}

function Line({ children, delay }: { children: React.ReactNode; delay: number }) {
  return (
    <span className="block overflow-hidden">
      <motion.span
        initial={{ y: "110%" }}
        animate={{ y: "0%" }}
        transition={{ delay, duration: 1, ease: [0.16, 1, 0.3, 1] }}
        className="block"
      >
        {children}
      </motion.span>
    </span>
  );
}
