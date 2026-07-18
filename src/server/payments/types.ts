/**
 * Shared payment vocabulary, kept in its own leaf module so both the provider
 * interface and the concrete providers can import it without cycles.
 *
 * These string unions mirror the Postgres enums in ../db/orders.ts. Keep them in
 * lockstep with those enums (and their migrations).
 */

export type PaymentMethod = "cod" | "sslcommerz" | "bkash" | "bank_transfer";

export type PaymentTiming = "prepaid" | "postpaid";
