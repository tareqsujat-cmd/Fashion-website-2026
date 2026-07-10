"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";
import Link from "next/link";
import Button from "@/components/ui/Button";

/**
 * Route-level error boundary. Renders inside the root layout, so the nav,
 * footer and backdrop stay intact — a runtime fault never drops the visitor
 * onto an unbranded crash screen.
 *
 * Note: this Next version prefers `unstable_retry()` over `reset()` — it
 * re-fetches and re-renders the segment rather than only clearing error state.
 */
export default function Error({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    // Surfaces in the browser console today; swap for Sentry once monitoring
    // is wired (audit item H3).
    console.error(error);
  }, [error]);

  return (
    <div className="container-luxe flex min-h-[70vh] flex-col items-center justify-center gap-8 py-24 text-center">
      <span
        aria-hidden
        className="font-display text-[28vw] leading-none text-white/5 md:text-[18vw]"
      >
        500
      </span>
      <div className="-mt-[12vw] flex flex-col items-center gap-5 md:-mt-[8vw]">
        <span className="font-sans-luxe text-[11px] uppercase tracking-luxe text-gold">
          Something interrupted
        </span>
        <h1 className="max-w-xl font-display text-4xl text-cream md:text-6xl">
          A thread came loose
        </h1>
        <p className="max-w-md text-mist">
          An unexpected error occurred while preparing this page. Please try
          again — or return to the collection.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-4">
          <Button onClick={() => unstable_retry()} variant="solid" size="lg">
            Try again
          </Button>
          <Link
            href="/"
            className="font-sans-luxe text-xs uppercase tracking-wide-luxe text-cream underline-offset-4 hover:text-gold hover:underline"
          >
            Or return home →
          </Link>
        </div>

        {error.digest && (
          <p className="mt-8 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
            Reference: {error.digest}
          </p>
        )}
      </div>
    </div>
  );
}
