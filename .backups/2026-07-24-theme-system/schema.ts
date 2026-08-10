import {
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Identity, RBAC and audit schema (Phase 0b).
 *
 * Catalogue, inventory and order tables land in Phase 1/2. Nothing here depends
 * on them, so this can ship first and independently.
 *
 * Conventions enforced across the whole schema:
 *  - `timestamptz` everywhere. Never a naive timestamp.
 *  - Money (later) is integer minor units. Never a float.
 *  - Sessions store a *hash* of the token, never the token.
 *  - Deletion is soft/rare: `audit_logs` is append-only by design.
 */

export const actorTypeEnum = pgEnum("actor_type", ["admin", "customer", "system"]);
export const accountStatusEnum = pgEnum("account_status", ["active", "suspended"]);

/* ── Admin identity ─────────────────────────────────────────────────────── */

export const adminUsers = pgTable(
  "admin_users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    // Stored already lower-cased by the application; the unique index below is
    // the real guarantee against duplicate accounts differing only by case.
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    name: text("name").notNull(),
    status: accountStatusEnum("status").notNull().default("active"),

    // TOTP is mandatory for admins in production, but a user must exist before
    // they can enrol, so the secret is nullable until enrolment completes.
    totpSecret: text("totp_secret"),
    totpEnabledAt: timestamp("totp_enabled_at", { withTimezone: true }),

    // Brute-force controls.
    failedAttempts: integer("failed_attempts").notNull().default(0),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),

    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("admin_users_email_key").on(t.email)],
);

/* ── RBAC ───────────────────────────────────────────────────────────────── */

export const roles = pgTable(
  "roles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    key: text("key").notNull(), // e.g. "store_manager"
    name: text("name").notNull(),
    description: text("description"),
  },
  (t) => [uniqueIndex("roles_key_key").on(t.key)],
);

export const permissions = pgTable(
  "permissions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    key: text("key").notNull(), // e.g. "order:approve"
    description: text("description"),
  },
  (t) => [uniqueIndex("permissions_key_key").on(t.key)],
);

export const rolePermissions = pgTable(
  "role_permissions",
  {
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    permissionId: uuid("permission_id")
      .notNull()
      .references(() => permissions.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.roleId, t.permissionId] })],
);

export const adminUserRoles = pgTable(
  "admin_user_roles",
  {
    adminUserId: uuid("admin_user_id")
      .notNull()
      .references(() => adminUsers.id, { onDelete: "cascade" }),
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.adminUserId, t.roleId] })],
);

/* ── Sessions ───────────────────────────────────────────────────────────── */

/**
 * Opaque, server-side sessions — deliberately not stateless JWTs.
 *
 * An admin session must be revocable *the instant* someone is dismissed. A JWT
 * cannot be revoked without a denylist, at which point it is a session table
 * with extra steps. We store only SHA-256 of the token, so a database leak does
 * not hand the attacker live sessions.
 */
export const adminSessions = pgTable(
  "admin_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    adminUserId: uuid("admin_user_id")
      .notNull()
      .references(() => adminUsers.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    ip: text("ip"),
    userAgent: text("user_agent"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("admin_sessions_token_hash_key").on(t.tokenHash),
    index("admin_sessions_admin_user_id_idx").on(t.adminUserId),
  ],
);

/* ── Customer identity ──────────────────────────────────────────────────── */

export const customers = pgTable(
  "customers",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    // Phone is the IDENTITY. Accounts are phone-OTP passwordless: the verified
    // Bangladeshi mobile number is how a customer signs in and how their past
    // guest orders are linked to them. So it is NOT NULL and unique.
    phone: text("phone").notNull(),
    phoneVerifiedAt: timestamp("phone_verified_at", { withTimezone: true }),

    // Email is optional — many customers here have none, and login never needs
    // it. Kept unique (Postgres allows many NULLs in a unique index).
    email: text("email"),
    // Reserved for a possible future password path; unused by phone-OTP login.
    passwordHash: text("password_hash"),
    name: text("name"),

    status: accountStatusEnum("status").notNull().default("active"),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("customers_phone_key").on(t.phone),
    uniqueIndex("customers_email_key").on(t.email),
  ],
);

/**
 * Saved delivery addresses for a signed-in customer.
 *
 * These are conveniences for future checkouts. They are NOT the shipping address
 * of any past order — that is snapshotted onto the order itself (see orders), so
 * editing or deleting a saved address never rewrites where a courier was sent.
 */
export const customerAddresses = pgTable(
  "customer_addresses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    label: text("label"), // "Home", "Office" — optional
    recipientName: text("recipient_name").notNull(),
    phone: text("phone").notNull(),
    line1: text("line1").notNull(),
    line2: text("line2"),
    area: text("area").notNull(), // thana / upazila
    city: text("city").notNull(), // district
    postcode: text("postcode"),
    isDefault: integer("is_default").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("customer_addresses_customer_idx").on(t.customerId)],
);

export const customerSessions = pgTable(
  "customer_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    ip: text("ip"),
    userAgent: text("user_agent"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("customer_sessions_token_hash_key").on(t.tokenHash),
    index("customer_sessions_customer_id_idx").on(t.customerId),
  ],
);

/* ── Audit ──────────────────────────────────────────────────────────────── */

/**
 * Append-only. Every privileged mutation writes exactly one row.
 * `before`/`after` hold the changed columns only — never card data, never
 * password hashes.
 */
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorType: actorTypeEnum("actor_type").notNull(),
    actorId: uuid("actor_id"), // null for "system"
    action: text("action").notNull(), // e.g. "order.approve"
    entity: text("entity").notNull(), // e.g. "order"
    entityId: text("entity_id"),
    before: jsonb("before"),
    after: jsonb("after"),
    ip: text("ip"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("audit_logs_entity_idx").on(t.entity, t.entityId, t.createdAt),
    index("audit_logs_actor_idx").on(t.actorType, t.actorId, t.createdAt),
  ],
);

/* ── Catalogue & inventory (Phase 1) ─────────────────────────────────────────
   Kept in a separate file for readability; re-exported so drizzle-kit sees a
   single schema module and the client's `schema` object contains everything. */
export * from "./catalog";

/* ── Orders (Phase 2) ────────────────────────────────────────────────────── */
export * from "./orders";
