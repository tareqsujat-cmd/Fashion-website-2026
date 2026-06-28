import type { Metadata } from "next";
import Section from "@/components/ui/Section";
import TextReveal from "@/components/ui/TextReveal";
import Reveal from "@/components/ui/Reveal";
import Button from "@/components/ui/Button";
import FaqAccordion from "@/components/faq/FaqAccordion";
import { FAQS } from "@/lib/products";

export const metadata: Metadata = {
  title: "FAQ & Client Care",
  description:
    "Answers to common questions about sizing, shipping, returns, materials and made-to-measure services at Tareq and Co.",
};

export default function FaqPage() {
  return (
    <>
      <Section className="pt-20 md:pt-28">
        <span className="flex items-center gap-3 font-sans-luxe text-[11px] uppercase tracking-luxe text-gold">
          <span className="h-px w-8 bg-gold/60" /> Client Care
        </span>
        <TextReveal
          as="h1"
          text="Frequently Asked Questions"
          className="mt-5 max-w-4xl font-display text-5xl leading-tight text-cream md:text-7xl"
        />
        <Reveal delay={0.15}>
          <p className="mt-6 max-w-xl text-pretty text-base leading-relaxed text-mist">
            Everything you need to know about sizing, shipping, returns and the
            care of your Tareq and Co pieces.
          </p>
        </Reveal>
      </Section>

      <Section className="pt-0">
        <div className="mx-auto max-w-3xl">
          <FaqAccordion items={FAQS} />

          <div className="mt-16 rounded-3xl border border-white/10 glass p-10 text-center">
            <h2 className="font-display text-3xl text-cream">
              Still have a question?
            </h2>
            <p className="mx-auto mt-3 max-w-md text-sm text-mist">
              Our concierge team is available to help with anything not covered
              here.
            </p>
            <div className="mt-8 flex justify-center">
              <Button href="/contact" variant="gold" size="lg">
                Contact the concierge
              </Button>
            </div>
          </div>
        </div>
      </Section>
    </>
  );
}
