import Link from "next/link";
import { FOOTER_LINKS, SITE, SOCIALS } from "@/lib/constants";
import PaymentMarks from "@/components/ui/PaymentMarks";

/**
 * The footer: the last dark-panelled room of the house. Mahogany bed, one
 * gold hairline, three quiet columns and a signature. Nothing animated —
 * a good footer stands still.
 */
export default function Footer() {
  return (
    <footer className="wood-sheen grain relative">
      <div aria-hidden className="gold-rule" />

      <div className="container-luxe grid gap-16 py-20 md:py-28 lg:grid-cols-[1.4fr_repeat(3,1fr)]">
        {/* Signature */}
        <div>
          <p className="font-display text-3xl font-medium tracking-[0.14em] text-cream">
            TAREQ&nbsp;&amp;&nbsp;CO
          </p>
          <p className="mt-2 font-sans-luxe text-[9px] uppercase tracking-luxe text-gold">
            {SITE.tagline}
          </p>
          <p className="mt-8 max-w-sm text-sm leading-relaxed text-mist">
            {SITE.description}
          </p>
          <address className="mt-8 space-y-1.5 not-italic">
            <p className="text-[13px] leading-relaxed text-ash">{SITE.address}</p>
            <p className="text-[13px] text-ash">
              <a href={`mailto:${SITE.email}`} className="transition-colors hover:text-gold-soft">
                {SITE.email}
              </a>
            </p>
            <p className="text-[13px] text-ash">{SITE.phone}</p>
          </address>
        </div>

        {/* Link columns */}
        {FOOTER_LINKS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <p className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
              {col.title}
            </p>
            <div aria-hidden className="gold-rule mt-4 w-10" />
            <ul className="mt-6 space-y-3.5">
              {col.links.map((l) => (
                <li key={l.label}>
                  <Link
                    href={l.href}
                    className="font-display text-[17px] font-light text-fog transition-colors duration-300 hover:text-gold-soft"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      {/* Bottom bar */}
      <div className="border-t border-cream/8">
        <div className="container-luxe flex flex-col items-center justify-between gap-5 py-6 md:flex-row">
          <p className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
            ক্যাশ অন ডেলিভারি · Cash on delivery across Bangladesh
          </p>
          <PaymentMarks />
        </div>
        <div className="container-luxe flex flex-col items-center justify-between gap-5 border-t border-cream/8 py-6 md:flex-row">
          <p className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
            © {new Date().getFullYear()} {SITE.name}. Crafted with intention.
          </p>
          <div className="flex gap-7">
            {SOCIALS.map((s) => (
              <a
                key={s.label}
                href={s.href}
                target="_blank"
                rel="noreferrer"
                className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash transition-colors hover:text-gold-soft"
              >
                {s.label}
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
