"use client";

import Link from "next/link";
import { useForm } from "react-hook-form";
import { useState } from "react";
import { FiArrowRight } from "react-icons/fi";
import { FOOTER_LINKS, SOCIALS, SITE } from "@/lib/constants";
import Marquee from "@/components/ui/Marquee";

interface NewsletterForm {
  email: string;
}

export default function Footer() {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<NewsletterForm>();
  const [done, setDone] = useState(false);

  const onSubmit = () => {
    setDone(true);
    reset();
    setTimeout(() => setDone(false), 4000);
  };

  return (
    <footer className="relative z-10 mt-24 border-t border-white/8 bg-noir/60 backdrop-blur-xl">
      {/* Marquee */}
      <div className="border-b border-white/8 py-8">
        <Marquee
          items={["Crafted in Europe", "Worldwide Shipping", "Ethically Sourced", "Made to Last", "Quiet Luxury"]}
        />
      </div>

      <div className="container-luxe grid grid-cols-1 gap-14 py-16 md:grid-cols-2 lg:grid-cols-12">
        {/* Brand + newsletter */}
        <div className="flex flex-col gap-6 lg:col-span-4">
          <Link href="/" className="font-display text-3xl tracking-[0.15em] text-cream">
            {SITE.shortName}
          </Link>
          <p className="max-w-sm text-sm leading-relaxed text-mist">
            {SITE.description}
          </p>

          <div>
            <h4 className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
              Join the House
            </h4>
            <p className="mt-2 text-xs text-ash">
              Private access to new collections and atelier stories.
            </p>
            <form
              onSubmit={handleSubmit(onSubmit)}
              className="mt-4 flex items-center gap-2 border-b border-white/20 pb-2 focus-within:border-gold"
            >
              <input
                {...register("email", {
                  required: true,
                  pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                })}
                type="email"
                placeholder="Your email address"
                aria-label="Email address for newsletter"
                className="w-full bg-transparent font-body text-sm text-cream placeholder:text-ash focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Subscribe"
                className="text-gold transition-transform hover:translate-x-1"
              >
                <FiArrowRight size={18} />
              </button>
            </form>
            {errors.email && (
              <p role="alert" className="mt-2 text-[11px] text-bordeaux-soft">
                Please enter a valid email.
              </p>
            )}
            {done && (
              <p role="status" className="mt-2 text-[11px] text-gold">
                Welcome to the House. Check your inbox ✦
              </p>
            )}
          </div>
        </div>

        {/* Link columns */}
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-6 lg:col-start-7">
          {FOOTER_LINKS.map((col) => (
            <div key={col.title} className="flex flex-col gap-4">
              <h4 className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
                {col.title}
              </h4>
              <ul className="flex flex-col gap-2.5">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link
                      href={l.href}
                      className="group inline-flex text-sm text-fog transition-colors hover:text-cream"
                    >
                      <span className="relative">
                        {l.label}
                        <span className="absolute -bottom-0.5 left-0 h-px w-0 bg-gold transition-all duration-300 group-hover:w-full" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-white/8">
        <div className="container-luxe flex flex-col items-center justify-between gap-4 py-6 md:flex-row">
          <p className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
            © {new Date().getFullYear()} {SITE.name}. All rights reserved.
          </p>
          <div className="flex gap-5">
            {SOCIALS.map((s) => (
              <a
                key={s.label}
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-mist transition-colors hover:text-gold"
              >
                {s.label}
              </a>
            ))}
          </div>
          <p className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
            Designed with intention
          </p>
        </div>
      </div>
    </footer>
  );
}
