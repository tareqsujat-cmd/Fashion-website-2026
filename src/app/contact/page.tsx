import type { Metadata } from "next";
import { PiClockLight, PiEnvelopeSimpleLight, PiMapPinLight, PiPhoneLight } from "react-icons/pi";
import { SITE } from "@/lib/constants";
import Reveal from "@/components/ui/Reveal";
import Button from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Contact & Appointments",
  description:
    "Reach the Tareq & Co ateliers in Dhaka and New York — client care, private fittings and press.",
};

/**
 * Contact, the way a boutique does it: addresses, hours and a person to
 * write to. No web form pretending someone reads a queue — a written email
 * reaches the same hands that cut the cloth.
 */
const CHANNELS = [
  {
    icon: PiEnvelopeSimpleLight,
    title: "Write to the House",
    lines: [SITE.email],
    href: `mailto:${SITE.email}`,
  },
  {
    icon: PiPhoneLight,
    title: "Client Care",
    lines: [SITE.phone, "Saturday–Thursday · 10:00–20:00 BST"],
    href: `tel:${SITE.phone.replace(/[^+\d]/g, "")}`,
  },
  {
    icon: PiMapPinLight,
    title: "The Ateliers",
    lines: ["House 12, Gulshan Avenue, Dhaka", "530 Fifth Avenue, New York"],
  },
  {
    icon: PiClockLight,
    title: "Private Fittings",
    lines: ["By appointment only", "Allow two hours; bring nothing but yourself"],
  },
] as const;

export default function ContactPage() {
  return (
    <div className="pt-24 md:pt-28">
      <header className="container-luxe pb-16 pt-16 md:pt-24">
        <p className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
          Correspondence
        </p>
        <div aria-hidden className="gold-rule mt-5 w-24" />
        <h1 className="mt-7 max-w-3xl font-display text-5xl font-light leading-[1.05] text-cream md:text-7xl">
          Speak with the house
        </h1>
        <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-mist">
          For fittings, orders, press or repairs. A person answers — the same
          people who make the clothes.
        </p>
      </header>

      <section className="container-luxe grid gap-6 pb-24 sm:grid-cols-2 md:pb-32">
        {CHANNELS.map((c, i) => (
          <Reveal key={c.title} delay={i * 0.07}>
            <div className="flex h-full flex-col rounded-3xl border border-cream/10 bg-charcoal/40 p-9">
              <c.icon aria-hidden className="h-7 w-7 text-gold" />
              <h2 className="mt-5 font-display text-2xl font-light text-cream">{c.title}</h2>
              <div className="mt-3 space-y-1.5">
                {c.lines.map((l) => (
                  <p key={l} className="text-sm leading-relaxed text-mist">
                    {l}
                  </p>
                ))}
              </div>
              {"href" in c && c.href && (
                <a
                  href={c.href}
                  className="mt-auto pt-6 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-gold transition-colors hover:text-gold-soft"
                >
                  Reach out →
                </a>
              )}
            </div>
          </Reveal>
        ))}
      </section>

      <div className="container-luxe pb-28 text-center md:pb-40">
        <Reveal>
          <p className="mx-auto max-w-xl font-display text-2xl font-light italic text-pearl">
            An appointment is an afternoon. Come unhurried.
          </p>
          <div className="mt-8">
            <Button href={`mailto:${SITE.email}?subject=Private%20fitting`}>
              Request an Appointment
            </Button>
          </div>
        </Reveal>
      </div>
    </div>
  );
}
