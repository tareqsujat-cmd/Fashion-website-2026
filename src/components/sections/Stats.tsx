import Section from "@/components/ui/Section";
import Counter from "@/components/ui/Counter";
import { RevealGroup, RevealItem } from "@/components/ui/Reveal";

const STATS = [
  { to: 1962, label: "House Founded", prefix: "", suffix: "", decimals: 0 },
  { to: 150, label: "Artisan Pieces", suffix: "+", decimals: 0 },
  { to: 40, label: "Countries Served", suffix: "", decimals: 0 },
  { to: 4.9, label: "Average Rating", suffix: "★", decimals: 1 },
];

/** Animated number counters — house credentials at a glance. */
export default function Stats() {
  return (
    <Section className="py-16 cv-auto">
      {/* Frosted glass panel — the animated background reads through it. */}
      <div className="rounded-3xl glass px-6 py-12">
        <RevealGroup className="grid grid-cols-2 gap-10 md:grid-cols-4" stagger={0.12}>
          {STATS.map((s) => (
            <RevealItem
              key={s.label}
              className="flex flex-col items-center text-center"
            >
              <Counter
                to={s.to}
                suffix={s.suffix}
                prefix={s.prefix}
                decimals={s.decimals}
                className="font-display text-5xl text-cream md:text-6xl"
              />
              <span className="mt-3 font-sans-luxe text-[10px] uppercase tracking-luxe text-gold-soft">
                {s.label}
              </span>
            </RevealItem>
          ))}
        </RevealGroup>
      </div>
    </Section>
  );
}
