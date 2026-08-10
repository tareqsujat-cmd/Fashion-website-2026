import type { Metadata } from "next";
import Reveal from "@/components/ui/Reveal";
import Button from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Help — Shipping, Returns & Sizing",
  description:
    "Delivery, returns, sizing and payment for Tareq & Co — the questions we get asked most.",
};

/**
 * Support, no chatbot. Native <details> accordions — keyboard accessible for
 * free, zero JavaScript — grouped the way people actually ask: getting it,
 * sending it back, sizing it, paying for it.
 */
const SECTIONS: { title: string; items: [string, string][] }[] = [
  {
    title: "Delivery",
    items: [
      [
        "How long does delivery take?",
        "Dhaka: 1–2 days. Anywhere else in Bangladesh: 2–4 days. We confirm every order by phone before it ships, so the clock starts at that call.",
      ],
      [
        "What does delivery cost?",
        "৳80 by courier, anywhere in the country — and free on orders over ৳5,000.",
      ],
      [
        "How is it packed?",
        "Every parcel goes out sealed and tracked, door to door, in our own packaging.",
      ],
    ],
  },
  {
    title: "Returns & Exchanges",
    items: [
      [
        "What is the returns window?",
        "Seven days from delivery, unworn with the tags still on. Message us and a courier collects it — no queueing at an office.",
      ],
      [
        "Can I swap a size?",
        "Yes. If it doesn't fit, exchange it for another size within seven days while it's unworn with tags on. Reach out and we'll sort the swap.",
      ],
    ],
  },
  {
    title: "Sizing & Fit",
    items: [
      [
        "How do the sizes run?",
        "True to the tape, cut with a relaxed street line. Hoodies and outerwear leave room for a layer; tees sit closer. Between sizes, size up for the looser fit.",
      ],
      [
        "Size guide",
        "XS 34″ · S 36″ · M 39″ · L 42″ · XL 45″ chest. On the borderline? Message us your measurements — a person answers with a real recommendation, not a chart.",
      ],
      [
        "The size I want is sold out.",
        "Drops are cut in small numbers, so sizes go fast. Message us and we'll tell you if it's coming back on the next run.",
      ],
    ],
  },
  {
    title: "Payment",
    items: [
      [
        "Cash on delivery?",
        "Always, at any order value. Pay the courier in taka once the parcel is in your hands. We confirm every order by phone first.",
      ],
      [
        "Can I pay online?",
        "Card, bKash and Nagad checkout is arriving soon. For now every order ships cash on delivery — nothing to pay until it reaches you.",
      ],
      [
        "Why do you verify my phone number?",
        "The verified number is how we confirm your order and how the courier finds you. It's the only thing standing between your parcel and a prank address.",
      ],
    ],
  },
];

export default function FaqPage() {
  return (
    <div className="pt-24 md:pt-28">
      <header className="container-luxe pb-14 pt-16 md:pt-24">
        <p className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
          Help
        </p>
        <div aria-hidden className="gold-rule mt-5 w-24" />
        <h1 className="mt-7 max-w-3xl font-display text-5xl font-light leading-[1.05] text-cream md:text-7xl">
          Questions, answered
        </h1>
      </header>

      <div className="container-luxe max-w-4xl pb-28 md:pb-40">
        {SECTIONS.map((section, si) => (
          <Reveal key={section.title} delay={si * 0.05}>
            <section className="mt-12 first:mt-0">
              <h2 className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
                {section.title}
              </h2>
              <div className="mt-4 divide-y divide-cream/8 border-y border-cream/8">
                {section.items.map(([q, a]) => (
                  <details key={q} className="group py-6">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-6 font-display text-xl font-light text-pearl transition-colors hover:text-cream [&::-webkit-details-marker]:hidden">
                      {q}
                      <span
                        aria-hidden
                        className="shrink-0 text-gold transition-transform duration-500 [transition-timing-function:var(--ease-luxe)] group-open:rotate-45"
                      >
                        +
                      </span>
                    </summary>
                    <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-mist">{a}</p>
                  </details>
                ))}
              </div>
            </section>
          </Reveal>
        ))}

        <div className="mt-16 text-center">
          <p className="font-display text-xl font-light italic text-mist">
            Anything we missed? A real person will answer.
          </p>
          <div className="mt-6">
            <Button href="/contact" variant="outline">
              Get in Touch
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
