import Section from "@/components/ui/Section";
import Marquee from "@/components/ui/Marquee";
import Reveal from "@/components/ui/Reveal";
import { BRAND_PARTNERS } from "@/lib/products";

/** Featured maisons / partner labels presented as a quiet dual marquee. */
export default function Brands() {
  return (
    <Section id="brands" className="py-16 cv-auto">
      <Reveal direction="none" className="mb-10 text-center">
        <span className="font-sans-luxe text-[11px] uppercase tracking-luxe text-gold">
          Featured Houses
        </span>
      </Reveal>
      <div className="flex flex-col gap-6">
        <Marquee items={BRAND_PARTNERS} />
        <Marquee items={[...BRAND_PARTNERS].reverse()} reverse />
      </div>
    </Section>
  );
}
