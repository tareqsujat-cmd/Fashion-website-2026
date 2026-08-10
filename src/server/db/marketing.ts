import {
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { adminUsers, customers } from "./schema";

/**
 * Marketing — campaigns, and the record of who received one.
 *
 * Kept apart from transactional notifications on purpose. An order notification
 * is owed to the customer and is sent whether or not they like marketing; a
 * campaign is a favour they granted and can withdraw at any moment. Mixing the
 * two in one table is how a business ends up mailing an unsubscribed person a
 * "sale ends tonight" and calling it a receipt.
 */

export const campaignStatusEnum = pgEnum("campaign_status", [
  "draft",
  "sending",
  "sent",
  "failed",
]);

export const campaigns = pgTable(
  "campaigns",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    /** Internal label, never shown to a customer. */
    name: text("name").notNull(),

    subject: text("subject").notNull(),
    /** The grey line clients preview after the subject. */
    preheader: text("preheader"),
    heading: text("heading").notNull(),
    /** Body copy. Blank-line separated paragraphs, escaped at render time. */
    body: text("body").notNull(),
    ctaLabel: text("cta_label"),
    ctaUrl: text("cta_url"),

    status: campaignStatusEnum("status").notNull().default("draft"),

    /* Counters, written as the send progresses so a half-finished campaign is
       legible in the UI rather than a mystery. */
    recipientCount: integer("recipient_count").notNull().default(0),
    sentCount: integer("sent_count").notNull().default(0),
    failedCount: integer("failed_count").notNull().default(0),

    createdBy: uuid("created_by").references(() => adminUsers.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    startedAt: timestamp("started_at", { withTimezone: true }),
    sentAt: timestamp("sent_at", { withTimezone: true }),
  },
  (t) => [index("campaigns_status_idx").on(t.status, t.createdAt)],
);

export const campaignSends = pgTable(
  "campaign_sends",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaigns.id, { onDelete: "cascade" }),
    /* Nullable, and NOT the deduplication key: a customer may be deleted long
       after a campaign went out, and the record of having mailed that address
       must survive them. */
    customerId: uuid("customer_id").references(() => customers.id, { onDelete: "set null" }),
    recipient: text("recipient").notNull(),
    status: text("status").notNull(), // sent | failed
    providerRef: text("provider_ref"),
    error: text("error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    /* One email per address per campaign, enforced by the database rather than
       by the sender's good intentions. This is what makes a resumed or
       double-clicked send safe: the second attempt collides and is skipped. */
    uniqueIndex("campaign_sends_unique").on(t.campaignId, t.recipient),
    index("campaign_sends_campaign_idx").on(t.campaignId, t.createdAt),
  ],
);
