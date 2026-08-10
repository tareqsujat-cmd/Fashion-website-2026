import Link from "next/link";
import Reveal from "@/components/ui/Reveal";

/**
 * The plaque above the boutique floor: four promises, stated once and
 * quietly, in the band between the film and the wardrobe.
 *
 * Deliberately a BAND, not a room — hairline rules, small type, a fraction
 * of the vertical space every other section takes. A first-time buyer in
 * Bangladesh asks "will it arrive, can I pay on delivery, can I send it
 * back?" before they ask anything else; answering in the first breath
 * removes the objection before it forms. No icons, no badges, no emoji —
 * a luxury house states its terms, it does not advertise them.
 *
 * Every line here is the FAQ's own answer, shortened. If the policy on
 * /faq changes, change it here too — a promise that disagrees with itself
 * is worse than no promise.
 */
const PROMISES = [
  ["Cash on Delivery", "Pay the courier in taka, at any order value."],
  ["Delivered Nationwide", "Dhaka in 1–2 days; anywhere in Bangladesh in 2–4."],
  ["Seven-Day Returns", "Unworn with tags — a courier collects from you."],
  ["Repaired for Life", "Free repairs for as long as you own the garment."],
] as const;

export default function TrustRibbon() {
  return (
    <section
      aria-label="The house's terms"
      className="cv-auto border-y border-cream/8"
    >
      <div className="container-luxe">
        <ul className="grid grid-cols-2 gap-x-6 gap-y-8 py-9 md:grid-cols-4 md:gap-x-0 md:py-11">
          {PROMISES.map(([term, detail], i) => (
            <li
              key={term}
              className="md:border-l md:border-cream/8 md:px-8 md:first:border-l-0 md:first:pl-0 md:last:pr-0"
            >
              <Reveal y={14} delay={i * 0.07}>
                <Link href="/faq" className="group block">
                  <p className="font-sans-luxe text-[9px] uppercase tracking-luxe text-gold transition-colors duration-500 group-hover:text-gold-soft">
                    {term}
                  </p>
                  <p className="mt-2 text-[13px] leading-relaxed text-mist transition-colors duration-500 group-hover:text-pearl">
                    {detail}
                  </p>
                </Link>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
