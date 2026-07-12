import type { Metadata } from "next";
import CheckoutClient from "./CheckoutClient";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Complete your order — cash on delivery across Bangladesh.",
  robots: { index: false, follow: false },
};

/** The bag lives in localStorage, so the page itself is dynamic. */
export const dynamic = "force-dynamic";

export default function CheckoutPage() {
  return <CheckoutClient />;
}
