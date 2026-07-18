/**
 * ⚠️ QUARANTINED — UNVERIFIED CODE ⚠️
 *
 * The real BulkSMSBD client. It has NEVER been run against BulkSMSBD, because
 * this environment has no API key and no network egress. Treat it as a
 * best-effort transcription of the documented HTTP API, not something proven.
 *
 * What IS proven (by the console provider and the OTP tests) is everything
 * around it: rate limiting, hashed codes, the send being dispatched on every
 * OTP, and a send failure surfacing to the user rather than silently dropping
 * the code. Swapping this in for the console provider changes only send().
 *
 * Docs: https://bulksmsbd.net (API → smsapi). Success is response_code 202.
 */

import { SmsError, type SmsProvider, type SmsResult } from "./provider";

interface BulkConfig {
  apiKey: string;
  senderId: string;
  baseUrl: string;
}

function loadConfig(): BulkConfig {
  const apiKey = process.env["SMS_API_KEY"];
  const senderId = process.env["SMS_SENDER_ID"];
  const baseUrl = process.env["SMS_BASE_URL"] || "https://bulksmsbd.net/api/smsapi";
  if (!apiKey || !senderId) {
    throw new SmsError(
      "unavailable",
      "SMS is not configured (SMS_API_KEY / SMS_SENDER_ID). This provider is unverified and disabled until credentials exist.",
    );
  }
  return { apiKey, senderId, baseUrl };
}

/** BulkSMSBD wants the number without a leading '+' (8801XXXXXXXXX). */
function toBulkNumber(e164: string): string {
  return e164.replace(/^\+/, "");
}

export const bulkSmsBdProvider: SmsProvider = {
  name: "bulksmsbd",
  async send(to: string, message: string): Promise<SmsResult> {
    const cfg = loadConfig();

    const body = new URLSearchParams({
      api_key: cfg.apiKey,
      type: "text",
      senderid: cfg.senderId,
      number: toBulkNumber(to),
      message,
    });

    // Bounded — a hung SMS gateway must not hang the OTP request forever.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    let res: Response;
    try {
      res = await fetch(cfg.baseUrl, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
        signal: controller.signal,
      });
    } catch {
      throw new SmsError("unavailable", "SMS gateway did not respond.");
    } finally {
      clearTimeout(timer);
    }

    if (!res.ok) {
      throw new SmsError("unavailable", `SMS gateway HTTP ${res.status}.`);
    }

    // The API returns JSON like { response_code: 202, message_id, success_message }.
    // Anything other than 202 is a rejection (bad number, sender id, balance…).
    const json = (await res.json().catch(() => ({}))) as {
      response_code?: number;
      message_id?: string | number;
      error_message?: string;
    };
    if (json.response_code !== 202) {
      throw new SmsError(
        "rejected",
        `SMS rejected (code ${json.response_code ?? "?"}): ${json.error_message ?? "unknown"}.`,
      );
    }

    return { providerRef: json.message_id != null ? String(json.message_id) : null };
  },
};
