import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentCustomer } from "@/server/customers/current";
import LoginClient from "./LoginClient";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AccountLoginPage() {
  // Already signed in? Nothing to do here.
  const customer = await getCurrentCustomer();
  if (customer) redirect("/account");

  return (
    <div className="container-luxe flex min-h-[70vh] max-w-md flex-col justify-center py-20">
      <h1 className="font-display text-4xl text-cream">Sign in</h1>
      <p className="mt-3 text-sm text-mist">
        Enter your mobile number and we&rsquo;ll text you a one-time code. No
        password needed.
      </p>
      <LoginClient />
    </div>
  );
}
