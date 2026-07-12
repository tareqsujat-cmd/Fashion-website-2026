"use server";

import { headers } from "next/headers";
import { getDb } from "@/server/db/client";
import { priceCart, CheckoutError } from "@/server/orders/pricing";
import type { CheckoutLine } from "@/server/orders/pricing";
import { checkoutCartSchema } from "@/server/orders/pricing";
import { OtpError, sendOtp, verifyOtp } from "@/server/orders/phone-otp";
import {
  OrderError,
  placeOrder,
  placeOrderSchema,
} from "@/server/orders/checkout";
import { OutOfStockError } from "@/server/orders/inventory-reservation";

/**
 * Checkout server actions.
 *
 * Every amount the customer is shown comes back from the server, priced from the
 * database. The browser's cart is treated as a list of *intentions*
 * — (variantId, quantity) — and nothing more.
 */

async function clientIp(): Promise<string | null> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
}

/* ── Repricing ──────────────────────────────────────────────────────────────*/

export interface QuoteState {
  ok: boolean;
  error?: string;
  quote?: {
    lines: {
      variantId: string;
      name: string;
      sku: string;
      size: string;
      colorName: string;
      imageUrl: string | null;
      unitPriceMinor: number;
      quantity: number;
      lineTotalMinor: number;
    }[];
    subtotalMinor: number;
    discountMinor: number;
    shippingMinor: number;
    totalMinor: number;
    couponCode: string | null;
  };
}

/**
 * Reprice the cart on the server so the customer sees the REAL total before
 * they commit — the same figure the order will be written with.
 */
export async function quoteCart(
  rawCart: unknown,
  couponCode?: string,
): Promise<QuoteState> {
  const parsed = checkoutCartSchema.safeParse(rawCart);
  if (!parsed.success) {
    return { ok: false, error: "Your bag could not be read. Please refresh." };
  }

  try {
    const cart = await priceCart(getDb(), parsed.data as CheckoutLine[], {
      couponCode,
    });
    return {
      ok: true,
      quote: {
        lines: cart.lines.map((l) => ({
          variantId: l.variantId,
          name: l.productName,
          sku: l.sku,
          size: l.size,
          colorName: l.colorName,
          imageUrl: l.imageUrl,
          unitPriceMinor: l.unitPriceMinor,
          quantity: l.quantity,
          lineTotalMinor: l.lineTotalMinor,
        })),
        subtotalMinor: cart.subtotalMinor,
        discountMinor: cart.discountMinor,
        shippingMinor: cart.shippingMinor,
        totalMinor: cart.totalMinor,
        couponCode: cart.couponCode,
      },
    };
  } catch (err) {
    if (err instanceof CheckoutError) return { ok: false, error: err.message };
    throw err;
  }
}

/* ── Phone OTP ──────────────────────────────────────────────────────────────*/

export interface OtpState {
  ok: boolean;
  error?: string;
  sent?: boolean;
  /**
   * DEV ONLY. No SMS provider is wired yet, so the code is echoed back to make
   * the flow testable. `NODE_ENV` gates it — shipping this in production would
   * hand every attacker a free OTP.
   */
  devCode?: string;
}

export async function requestOtp(phone: string): Promise<OtpState> {
  try {
    const sent = await sendOtp(getDb(), phone, { ip: await clientIp() });

    // ⚠ Replace with a real SMS gateway before launch. A local Bangladeshi
    // aggregator is ~10-20x cheaper per message than Twilio.
    if (process.env.NODE_ENV !== "production") {
      console.warn(`[dev] OTP for ${sent.phone}: ${sent.code}`);
      return { ok: true, sent: true, devCode: sent.code };
    }

    return { ok: true, sent: true };
  } catch (err) {
    if (err instanceof OtpError) return { ok: false, error: err.message };
    throw err;
  }
}

export async function confirmOtp(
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

/* ── Placing the order ──────────────────────────────────────────────────────*/

export interface PlaceState {
  ok: boolean;
  error?: string;
  orderNumber?: string;
}

export async function submitOrder(raw: unknown): Promise<PlaceState> {
  // `.strict()` — a payload carrying a price does not merely get ignored, it
  // fails to parse. The client cannot dictate an amount.
  const parsed = placeOrderSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Please check the details above and try again.",
    };
  }

  try {
    const placed = await placeOrder(getDb(), parsed.data, {
      ip: await clientIp(),
    });
    return { ok: true, orderNumber: placed.orderNumber };
  } catch (err) {
    if (err instanceof OrderError) return { ok: false, error: err.message };
    if (err instanceof CheckoutError) return { ok: false, error: err.message };
    if (err instanceof OutOfStockError) {
      return {
        ok: false,
        error: "One of your items just sold out. Please review your bag.",
      };
    }
    throw err;
  }
}
