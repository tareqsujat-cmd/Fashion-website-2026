/**
 * Route-level loading state: the house monogram over walnut, breathing
 * once — a lit shopfront, not a scaffold of grey skeletons. Shown only in
 * the brief gap while a dynamic route streams in.
 */
export default function Loading() {
  return (
    <div className="wood-sheen grain relative flex min-h-screen flex-col items-center justify-center gap-6">
      <p className="animate-pulse font-display text-3xl font-medium tracking-[0.14em] text-cream">
        TAREQ&nbsp;&amp;&nbsp;CO
      </p>
      <div aria-hidden className="gold-rule w-24" />
      <p className="font-sans-luxe text-[9px] uppercase tracking-luxe text-ash">
        One moment
      </p>
    </div>
  );
}
