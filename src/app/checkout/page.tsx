import type { Metadata } from "next";
import { Suspense } from "react";
import CheckoutClient from "./CheckoutClient";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Complete your order — cash on delivery or secure online payment.",
  robots: { index: false },
};

/**
 * The checkout shell. All the work happens in the client component (the bag
 * lives in localStorage); Suspense is required because the client reads
 * useSearchParams for gateway-return notices.
 */
export default function CheckoutPage() {
  return (
    <div className="pt-24 md:pt-28">
      <header className="container-luxe pb-2 pt-16 md:pt-20">
        <p className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
          The Final Fitting
        </p>
        <div aria-hidden className="gold-rule mt-5 w-24" />
        <h1 className="mt-7 font-display text-5xl font-light leading-[1.05] text-cream md:text-6xl">
          Checkout
        </h1>
      </header>
      <Suspense>
        <CheckoutClient />
      </Suspense>
    </div>
  );
}
