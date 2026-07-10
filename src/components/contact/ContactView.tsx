"use client";

import { useForm } from "react-hook-form";
import { useState } from "react";
import { motion } from "motion/react";
import { FiMail, FiPhone, FiMapPin, FiSend } from "react-icons/fi";
import TextReveal from "@/components/ui/TextReveal";
import Reveal from "@/components/ui/Reveal";
import { SITE } from "@/lib/constants";
import { cn } from "@/lib/utils";

interface FormValues {
  name: string;
  email: string;
  subject: string;
  message: string;
}

export default function ContactView() {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>();
  const [sent, setSent] = useState(false);

  const onSubmit = async () => {
    await new Promise((r) => setTimeout(r, 800));
    setSent(true);
    reset();
    setTimeout(() => setSent(false), 5000);
  };

  return (
    <div className="container-luxe py-16 md:py-24">
      <div className="grid grid-cols-1 gap-16 lg:grid-cols-2">
        {/* Left */}
        <div>
          <span className="flex items-center gap-3 font-sans-luxe text-[11px] uppercase tracking-luxe text-gold">
            <span className="h-px w-8 bg-gold/60" /> Client Care
          </span>
          <TextReveal
            as="h1"
            text="Speak to a Concierge"
            className="mt-5 font-display text-5xl leading-tight text-cream md:text-7xl"
          />
          <Reveal delay={0.15}>
            <p className="mt-6 max-w-md text-pretty text-base leading-relaxed text-mist">
              Whether you seek styling advice, a made-to-measure consultation, or
              support with an order, our team is here to assist with discretion
              and care.
            </p>
          </Reveal>

          <div className="mt-12 flex flex-col gap-6">
            {[
              { icon: FiMail, label: "Email", value: SITE.email, href: `mailto:${SITE.email}` },
              { icon: FiPhone, label: "Telephone", value: SITE.phone, href: `tel:${SITE.phone}` },
              { icon: FiMapPin, label: "Ateliers", value: SITE.address },
            ].map((c) => (
              <Reveal key={c.label} direction="left">
                <div className="flex items-start gap-4">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-gold/30 text-gold">
                    <c.icon size={18} />
                  </span>
                  <div>
                    <p className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
                      {c.label}
                    </p>
                    {c.href ? (
                      <a
                        href={c.href}
                        className="font-display text-lg text-cream hover:text-gold"
                      >
                        {c.value}
                      </a>
                    ) : (
                      <p className="font-display text-lg text-cream">{c.value}</p>
                    )}
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>

        {/* Form */}
        <Reveal direction="right">
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="flex flex-col gap-5 rounded-3xl border border-white/10 glass p-7 md:p-10"
          >
            <Field label="Full name" error={errors.name?.message}>
              <input
                {...register("name", { required: "Please enter your name" })}
                className={inputCls(!!errors.name)}
                placeholder="Your name"
              />
            </Field>
            <Field label="Email" error={errors.email?.message}>
              <input
                type="email"
                {...register("email", {
                  required: "Please enter your email",
                  pattern: {
                    value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                    message: "Please enter a valid email",
                  },
                })}
                className={inputCls(!!errors.email)}
                placeholder="you@example.com"
              />
            </Field>
            <Field label="Subject" error={errors.subject?.message}>
              <select
                {...register("subject", { required: "Please select a subject" })}
                className={cn(inputCls(!!errors.subject), "appearance-none")}
                defaultValue=""
              >
                <option value="" disabled>
                  Select a subject
                </option>
                <option>Styling advice</option>
                <option>Made-to-measure</option>
                <option>Order support</option>
                <option>Press enquiry</option>
                <option>Other</option>
              </select>
            </Field>
            <Field label="Message" error={errors.message?.message}>
              <textarea
                rows={5}
                {...register("message", {
                  required: "Please enter a message",
                  minLength: { value: 10, message: "A little more detail, please" },
                })}
                className={cn(inputCls(!!errors.message), "resize-none")}
                placeholder="How may we assist you?"
              />
            </Field>

            <button
              type="submit"
              disabled={isSubmitting}
              data-cursor=""
              className="group inline-flex items-center justify-center gap-2 rounded-full bg-cream py-4 font-sans-luxe text-xs uppercase tracking-wide-luxe text-noir transition-colors hover:bg-gold disabled:opacity-60"
            >
              {isSubmitting ? "Sending…" : "Send message"}
              <FiSend className="transition-transform group-hover:translate-x-1" />
            </button>

            {sent && (
              <motion.p
                role="status"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-center text-sm text-gold"
              >
                Thank you. A concierge will be in touch within 24 hours ✦
              </motion.p>
            )}
          </form>
        </Reveal>
      </div>
    </div>
  );
}

function inputCls(hasError: boolean) {
  return cn(
    "w-full rounded-xl border bg-noir/40 px-4 py-3.5 font-body text-sm text-cream placeholder:text-ash focus:outline-none",
    hasError
      ? "border-bordeaux-soft focus:border-bordeaux-soft"
      : "border-white/15 focus:border-gold",
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-2">
      <span className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
        {label}
      </span>
      {children}
      {error && (
        <span role="alert" className="text-[11px] text-bordeaux-soft">
          {error}
        </span>
      )}
    </label>
  );
}
