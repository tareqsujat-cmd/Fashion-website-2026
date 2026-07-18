"use client";

/** Route error boundary, dressed in the house materials. */
export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="wood-sheen grain relative flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
      <p className="font-sans-luxe text-[11px] uppercase tracking-luxe text-gold">
        A Loose Thread
      </p>
      <div aria-hidden className="gold-rule w-24" />
      <h1 className="max-w-xl font-display text-4xl font-light leading-[1.1] text-cream md:text-5xl">
        Something went wrong on our side.
      </h1>
      <p className="max-w-md text-[15px] leading-relaxed text-mist">
        The fault has been noted in the workroom. Trying again usually mends it.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-4 rounded-full border border-gold/50 px-9 py-3.5 font-sans-luxe text-[11px] uppercase tracking-[0.25em] text-gold transition-colors duration-500 hover:bg-gold/10"
      >
        Try Again
      </button>
    </div>
  );
}
