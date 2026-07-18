import Button from "@/components/ui/Button";

/** 404 — an empty room in the house, signposted politely. */
export default function NotFound() {
  return (
    <div className="wood-sheen grain relative flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
      <p className="font-sans-luxe text-[11px] uppercase tracking-luxe text-gold">404</p>
      <div aria-hidden className="gold-rule w-24" />
      <h1 className="max-w-xl font-display text-4xl font-light leading-[1.1] text-cream md:text-5xl">
        This room is not part of the house.
      </h1>
      <p className="max-w-md text-[15px] leading-relaxed text-mist">
        The page may have been moved, retired, or never cut. The collection,
        however, is exactly where it should be.
      </p>
      <div className="mt-4 flex gap-6">
        <Button href="/">Return Home</Button>
        <Button href="/shop" variant="ghost">
          The Collection
        </Button>
      </div>
    </div>
  );
}
