import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "../db/client";
import type { Database } from "../db/client";
import { CUSTOMER_COOKIE } from "../auth/session";
import { resolveCustomer, type CustomerPrincipal } from "./session";

/**
 * The signed-in customer for this request, or null.
 *
 * Unlike requireAdmin, most storefront pages are public and merely want to KNOW
 * whether someone is logged in (to greet them, prefill checkout, show an account
 * link). So the soft form returns null rather than redirecting.
 */
export async function getCurrentCustomer(): Promise<CustomerPrincipal | null> {
  const jar = await cookies();
  const token = jar.get(CUSTOMER_COOKIE)?.value;
  return resolveCustomer(getDb(), token);
}

/** For pages that genuinely require an account (order history, addresses). */
export async function requireCustomer(): Promise<{
  db: Database;
  customer: CustomerPrincipal;
}> {
  const jar = await cookies();
  const token = jar.get(CUSTOMER_COOKIE)?.value;
  const db = getDb();
  const customer = await resolveCustomer(db, token);
  // redirect() throws (NEXT_REDIRECT); never place it inside a try/catch.
  if (!customer) redirect("/account/login");
  return { db, customer };
}
