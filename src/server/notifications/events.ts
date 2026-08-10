/**
 * The moments an order tells the customer something.
 *
 * Shared by every channel (SMS in order-notify.ts, email in order-email.ts) so
 * they stay in step: whatever the set of events is, both channels build from the
 * same list. Only these four are worth a message — "packed" deliberately is not.
 */
export type OrderNotificationEvent =
  | "order_received"
  | "order_confirmed"
  | "order_shipped"
  | "order_cancelled";
