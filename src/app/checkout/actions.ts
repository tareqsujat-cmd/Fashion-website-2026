"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { getDb } from "@/server/db/client";
import { getCurrentCustomer } from "@/server/customers/current";
import { listAddresses } from "@/server/customers/addresses";
import { sendOtp, verifyOtp, normalisePhone, OtpError } from "@/server/orders/phone-otp";
import { placeOrder, placeOrderSchema, OrderError } from "@/server/orders/checkout";
import { initiatePrepaidOrder } from "@/server/orders/prepaid";
import { CheckoutError } from "@/server/orders/pricing";
import { PaymentError } from "@/server/payments/provider";

/**
 * Checkout server actions — thin doors into the order engine.
 *
 * All pricing, stock reservation and fraud controls live in src/server; these
 * actions only gather the request context (IP, signed-in customer) and map
 * domain errors to messages a customer can act on. The cart payload carries
 * (variantId, quantity) and NOTHING else — the server reprices everything.
 */

async function reqMeta() {
  const h = await headers();
  return { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null };
}

export interface OtpState {
  ok: boolean;
  error?: string;
  /** DEV ONLY echo, gated on NODE_ENV, for working without an SMS provider. */
  devCode?: string;
}

export async function requestCheckoutOtp(phone: string): Promise<OtpState> {
  try {
    const { ip } = await reqMeta();
    const sent = await sendOtp(getDb(), phone, { ip });
    if (process.env.NODE_ENV !== "production") {
      return { ok: true, devCode: sent.code };
    }
    return { ok: true };
  } catch (err) {
    if (err instanceof OtpError) return { ok: false, error: err.message };
    throw err;
  }
}

export async function verifyCheckoutOtp(
  phone: string,
  code: string,
): Promise<OtpState> {
  try {
    await verifyOtp(getDb(), phone, code);
    return { ok: true };
  } catch (err) {
    if (err instanceof OtpError) return { ok: false, error: err.message };
    throw err;
  }
}

/** True when the signed-in account's verified phone matches this order. */
export async function checkoutIdentity(): Promise<{
  name: string | null;
  phone: string | null;
  email: string | null;
}> {
  const customer = await getCurrentCustomer();
  if (!customer) return { name: null, phone: null, email: null };
  return { name: customer.name, phone: customer.phone, email: customer.email };
}

export interface SavedAddress {
  id: string;
  label: string | null;
  recipientName: string;
  line1: string;
  line2: string | null;
  area: string;
  city: string;
  postcode: string | null;
}

/**
 * The signed-in customer's saved addresses, for one-tap prefill. Guests get
 * an empty list; the query is always scoped to the session's own customer.
 */
export async function checkoutSavedAddresses(): Promise<SavedAddress[]> {
  const customer = await getCurrentCustomer();
  if (!customer) return [];
  const rows = await listAddresses(getDb(), customer.customerId);
  return rows.map((r) => ({
    id: r.id,
    label: r.label,
    recipientName: r.recipientName,
    line1: r.line1,
    line2: r.line2,
    area: r.area,
    city: r.city,
    postcode: r.postcode,
  }));
}

const submitSchema = placeOrderSchema;
export type SubmitOrderInput = z.infer<typeof submitSchema>;

export type SubmitOrderResult =
  | { ok: false; error: string }
  | { ok: true; kind: "confirmed"; orderNumber: string; token: string }
  | { ok: true; kind: "redirect"; url: string };

export async function submitOrder(raw: unknown): Promise<SubmitOrderResult> {
  const parsed = submitSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: "Please review the highlighted details and try again." };
  }
  const input = parsed.data;

  const db = getDb();
  const { ip } = await reqMeta();
  const customer = await getCurrentCustomer();

  const meta = {
    ip,
    customerId: customer?.customerId ?? null,
    // A signed-in account created via phone-OTP whose phone matches the order
    // has already proven this number; do not make them verify it twice.
    trustPhone:
      !!customer && normalisePhone(input.phone) === normalisePhone(customer.phone),
  };

  try {
    if (input.paymentMethod === "sslcommerz") {
      const initiated = await initiatePrepaidOrder(db, input, meta);
      return { ok: true, kind: "redirect", url: initiated.redirectUrl };
    }

    const order = await placeOrder(db, input, meta);
    return {
      ok: true,
      kind: "confirmed",
      orderNumber: order.orderNumber,
      token: order.accessToken,
    };
  } catch (err) {
    if (err instanceof OrderError || err instanceof CheckoutError) {
      return { ok: false, error: err.message };
    }
    if (err instanceof PaymentError) {
      return {
        ok: false,
        error: "The payment service could not be reached. Nothing was charged — please try again.",
      };
    }
    throw err;
  }
}
