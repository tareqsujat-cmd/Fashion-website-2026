import type { Metadata } from "next";
import Reveal from "@/components/ui/Reveal";
import Button from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Client Care — FAQ, Shipping & Size Guide",
  description:
    "Delivery, returns, sizing and care for Tareq & Co garments — everything client care answers most.",
};

/**
 * Client care, without a chatbot. Native <details> accordions — keyboard
 * accessible for free, zero JavaScript — grouped the way clients actually
 * ask: getting it, keeping it, fitting it, paying for it.
 */
const SECTIONS: { title: string; items: [string, string][] }[] = [
  {
    title: "Delivery",
    items: [
      [
        "How long does delivery take?",
        "Dhaka: 1–2 days. Elsewhere in Bangladesh: 2–4 days. Every order is confirmed by phone before it leaves the atelier, so the clock starts at that call.",
      ],
      [
        "What does delivery cost?",
        "৳80 by courier, anywhere in the country — and complimentary on orders over ৳5,000.",
      ],
      [
        "Is the parcel insured?",
        "Yes. Every parcel is insured door to door and packed in the house's signature wrapping.",
      ],
    ],
  },
  {
    title: "Returns & Repairs",
    items: [
      [
        "What is the returns window?",
        "Seven days from delivery, unworn with tags in place. Contact client care and a courier collects — you do not queue at an office.",
      ],
      [
        "A seam has opened after a year. Now what?",
        "Bring it home. Repairs are free for the life of the garment, at either atelier. It is the house's favourite kind of visit.",
      ],
    ],
  },
  {
    title: "Sizing & Fit",
    items: [
      [
        "How do the sizes run?",
        "True to the tape, cut with an editorial line. Outerwear allows for a knit beneath; tailoring is cut closer. Between sizes, take the larger — cloth can always come in.",
      ],
      [
        "Size guide",
        "XS 34″ · S 36″ · M 39″ · L 42″ · XL 45″ chest. Trousers 36–40 follow European sizing. For anything on the borderline, write to client care with your measurements — a person will answer with a recommendation, not a chart.",
      ],
      [
        "Can I be measured properly?",
        "Yes — book a private fitting at either atelier. It costs nothing and takes the guesswork out of everything after.",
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
        "Paying online?",
        "Cards, bKash, Nagad and Rocket, settled securely through SSLCommerz before dispatch. Nothing is charged until the gateway confirms.",
      ],
      [
        "Why do you verify my phone number?",
        "The verified number is how the house confirms your order and how the courier finds you. It is the only thing standing between your parcel and a prank address.",
      ],
    ],
  },
];

export default function FaqPage() {
  return (
    <div className="pt-24 md:pt-28">
      <header className="container-luxe pb-14 pt-16 md:pt-24">
        <p className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
          Client Care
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
            Anything unanswered deserves a person.
          </p>
          <div className="mt-6">
            <Button href="/contact" variant="outline">
              Contact Client Care
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
