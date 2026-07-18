/**
 * The SMS abstraction.
 *
 * One interface between the app and whichever gateway actually delivers a text.
 * Mirrors the payments design deliberately: the OTP code never imports a real
 * gateway, only an `SmsProvider`, so tests and local runs use an in-process
 * provider that touches no network, and the real BulkSMSBD client (unverified —
 * no API key or egress here) is reached only where credentials exist.
 */

export interface SmsResult {
  /** The gateway's own message id, when it returns one. For the audit trail. */
  providerRef: string | null;
}

export class SmsError extends Error {
  readonly code: "unavailable" | "rejected";
  constructor(code: SmsError["code"], message: string) {
    super(message);
    this.name = "SmsError";
    this.code = code;
  }
}

export interface SmsProvider {
  readonly name: string;
  /**
   * Deliver `message` to an E.164 number. MUST throw SmsError on any failure so
   * the caller can decide whether that failure should block the user flow.
   */
  send(to: string, message: string): Promise<SmsResult>;
}
