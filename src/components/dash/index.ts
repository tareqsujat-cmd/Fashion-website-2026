/**
 * The dashboard design system.
 *
 * One import site for both the admin portal and the customer account, so the
 * two cannot drift into looking like different products. Every primitive here
 * is a server component: the whole system costs 0 KB of client JavaScript.
 */

export { Card, CardTitle, PageHeader } from "./Surface";
export { Stat, Badge } from "./Stat";
export { Table, THead, TH, TBody, TR, TD } from "./Table";
export { EmptyState, Skeleton, StatSkeleton, InlineError } from "./Feedback";
export {
  fulfilmentMeta,
  paymentMeta,
  FULFILMENT_STATUS,
  PAYMENT_STATUS,
  PAYMENT_METHOD,
  TONE_CLASS,
} from "./tokens";
export type { Tone, StatusMeta } from "./tokens";
