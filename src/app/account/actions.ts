"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/server/db/client";
import { CUSTOMER_COOKIE, customerCookieOptions } from "@/server/auth/session";
import {
  CustomerAuthError,
  requestLoginOtp,
  verifyLoginOtp,
  updateProfile,
} from "@/server/customers/auth";
import { revokeCustomerSession } from "@/server/customers/session";
import { requireCustomer } from "@/server/customers/current";
import {
  addAddress,
  addressInputSchema,
  deleteAddress,
} from "@/server/customers/addresses";
import { OtpError } from "@/server/orders/phone-otp";

/**
 * Account server actions.
 *
 * Login is the same phone-OTP the checkout uses. There is no password anywhere.
 */

async function reqMeta() {
  const h = await headers();
  return {
    ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    userAgent: h.get("user-agent") ?? null,
  };
}

export interface LoginState {
  ok: boolean;
  error?: string;
  sent?: boolean;
  /** DEV ONLY echo, gated on NODE_ENV — no SMS provider is wired yet. */
  devCode?: string;
}

export async function requestCode(phone: string): Promise<LoginState> {
  try {
    const { ip } = await reqMeta();
    const sent = await requestLoginOtp(getDb(), phone, { ip });
    if (process.env.NODE_ENV !== "production") {
      return { ok: true, sent: true, devCode: sent.code };
    }
    return { ok: true, sent: true };
  } catch (err) {
    if (err instanceof CustomerAuthError || err instanceof OtpError) {
      return { ok: false, error: err.message };
    }
    throw err;
  }
}

export interface VerifyState {
  ok: boolean;
  error?: string;
}

export async function verifyCode(phone: string, code: string): Promise<VerifyState> {
  const db = getDb();
  const meta = await reqMeta();
  let result;
  try {
    result = await verifyLoginOtp(db, phone, code, meta);
  } catch (err) {
    if (err instanceof OtpError || err instanceof CustomerAuthError) {
      return { ok: false, error: err.message };
    }
    throw err;
  }

  const jar = await cookies();
  jar.set(CUSTOMER_COOKIE, result.token, customerCookieOptions(result.expiresAt));
  return { ok: true };
}

export async function logout(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(CUSTOMER_COOKIE)?.value;
  if (token) await revokeCustomerSession(getDb(), token);
  jar.delete(CUSTOMER_COOKIE);
  redirect("/");
}

export interface ProfileState {
  ok: boolean;
  error?: string;
}

export async function saveProfile(name: string, email: string): Promise<ProfileState> {
  const { db, customer } = await requireCustomer();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return { ok: false, error: "That email address does not look right." };
  }
  await updateProfile(db, customer.customerId, { name, email });
  return { ok: true };
}

export interface AddressState {
  ok: boolean;
  error?: string;
}

export async function createAddress(raw: unknown): Promise<AddressState> {
  const { db, customer } = await requireCustomer();
  const parsed = addressInputSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: "Please check the address fields." };
  }
  await addAddress(db, customer.customerId, parsed.data);
  return { ok: true };
}

export async function removeAddress(addressId: string): Promise<AddressState> {
  const { db, customer } = await requireCustomer();
  await deleteAddress(db, customer.customerId, addressId);
  return { ok: true };
}
