/**
 * The email abstraction.
 *
 * One interface between the app and whichever service actually delivers a
 * message. Mirrors the SMS design deliberately (src/server/sms/provider.ts): the
 * notification code never imports a real provider, only an `EmailProvider`, so
 * tests and local runs use an in-process provider that touches no network, and
 * the real Resend client (unverified — no API key or egress here) is reached
 * only where credentials exist.
 */

export interface EmailMessage {
  /** A single recipient address. */
  to: string;
  subject: string;
  /** Rich body. */
  html: string;
  /** Plain-text fallback — every real client should send both. */
  text: string;
  /**
   * An opt-out URL for bulk mail, emitted as `List-Unsubscribe` (plus
   * `List-Unsubscribe-Post` for one-click).
   *
   * Set on campaigns, never on transactional mail: an order confirmation is not
   * something a customer can decline. Gmail and Yahoo demote bulk senders that
   * omit it, so this is deliverability, not just courtesy.
   */
  listUnsubscribe?: string;
}

export interface EmailResult {
  /** The provider's own message id, when it returns one. For the audit trail. */
  providerRef: string | null;
}

export class EmailError extends Error {
  readonly code: "unavailable" | "rejected";
  constructor(code: EmailError["code"], message: string) {
    super(message);
    this.name = "EmailError";
    this.code = code;
  }
}

export interface EmailProvider {
  readonly name: string;
  /**
   * Deliver `message`. MUST throw EmailError on any failure so the caller can
   * record it. Unlike an OTP, a delivery failure here must never block an order
   * — that decision belongs to the caller, not this interface.
   */
  send(message: EmailMessage): Promise<EmailResult>;
}
