"use client";

import { useForm } from "react-hook-form";
import { useState } from "react";
import { motion } from "motion/react";
import Section from "@/components/ui/Section";
import TextReveal from "@/components/ui/TextReveal";
import { FiArrowRight } from "react-icons/fi";

interface FormValues {
  email: string;
}

/** Closing newsletter CTA with validated form and success state. */
export default function NewsletterCTA() {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>();
  const [done, setDone] = useState(false);

  const onSubmit = () => {
    setDone(true);
    reset();
  };

  return (
    <Section id="newsletter" className="cv-auto">
      {/* Frosted glass panel + gold ring — floats over the animated background
          instead of masking it with a solid charcoal→noir block. */}
      <div className="relative overflow-hidden rounded-[2.5rem] glass ring-1 ring-gold/20 px-6 py-20 text-center md:px-16">
        {/* glow */}
        <div className="pointer-events-none absolute -top-24 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-gold/10 blur-3xl" />

        <span className="font-sans-luxe text-[11px] uppercase tracking-luxe text-gold">
          Join the House
        </span>
        <TextReveal
          as="h2"
          text="Become a Tareq and Co Insider"
          className="mx-auto mt-4 max-w-3xl justify-center font-display text-4xl leading-tight text-cream md:text-6xl"
        />
        <p className="mx-auto mt-5 max-w-xl text-pretty text-sm leading-relaxed text-mist md:text-base">
          Private previews, early access to limited drops, and stories from the
          atelier — delivered with intention, never noise.
        </p>

        {done ? (
          <motion.p
            role="status"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mx-auto mt-10 max-w-md font-display text-xl text-gold"
          >
            Welcome to the House. Your first preview is on its way ✦
          </motion.p>
        ) : (
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="mx-auto mt-10 flex max-w-md flex-col gap-3 sm:flex-row"
          >
            <input
              {...register("email", {
                required: true,
                pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
              })}
              type="email"
              placeholder="Enter your email"
              aria-label="Email address for newsletter"
              className="h-14 flex-1 rounded-full border border-white/15 bg-white/5 px-6 font-body text-sm text-cream backdrop-blur-sm placeholder:text-ash focus:border-gold focus:outline-none"
            />
            <button
              type="submit"
              data-cursor=""
              className="group inline-flex h-14 items-center justify-center gap-2 rounded-full bg-cream px-8 font-sans-luxe text-xs uppercase tracking-wide-luxe text-noir transition-colors hover:bg-gold"
            >
              Subscribe
              <FiArrowRight className="transition-transform group-hover:translate-x-1" />
            </button>
          </form>
        )}
        {errors.email && (
          <p role="alert" className="mt-3 text-[11px] text-bordeaux-soft">
            Please enter a valid email address.
          </p>
        )}
      </div>
    </Section>
  );
}
