/**
 * Role-based access control.
 *
 * Permissions are the unit of authority; roles are merely named bundles of
 * them. This indirection is what lets you add a seventh role later without
 * touching a single call site.
 *
 * The guard in this file is the ONLY place authorisation is decided. It is
 * called from the data-access layer, never from a component and never relying
 * on middleware. Middleware redirects; it does not authorise. Hiding a button
 * is not access control.
 */

export const PERMISSIONS = {
  ORDER_READ: "order:read",
  ORDER_APPROVE: "order:approve",
  ORDER_REJECT: "order:reject",
  ORDER_CANCEL: "order:cancel",
  ORDER_REFUND: "order:refund",
  ORDER_FULFIL: "order:fulfil",

  PRODUCT_READ: "product:read",
  PRODUCT_WRITE: "product:write",
  PRODUCT_DELETE: "product:delete",

  INVENTORY_READ: "inventory:read",
  INVENTORY_ADJUST: "inventory:adjust",

  CUSTOMER_READ: "customer:read",
  CUSTOMER_SUSPEND: "customer:suspend",

  CONTENT_READ: "content:read",
  CONTENT_WRITE: "content:write",

  MARKETING_READ: "marketing:read",
  MARKETING_WRITE: "marketing:write",

  ANALYTICS_READ: "analytics:read",

  SETTINGS_WRITE: "settings:write",
  ADMIN_USER_MANAGE: "admin_user:manage",
  AUDIT_READ: "audit:read",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ROLE_KEYS = {
  ADMINISTRATOR: "administrator",
  STORE_MANAGER: "store_manager",
  INVENTORY_MANAGER: "inventory_manager",
  CUSTOMER_SUPPORT: "customer_support",
  MARKETING_MANAGER: "marketing_manager",
  CONTENT_MANAGER: "content_manager",
} as const;

export type RoleKey = (typeof ROLE_KEYS)[keyof typeof ROLE_KEYS];

const P = PERMISSIONS;

/**
 * Least privilege, deliberately.
 *
 * Note what Customer Support does NOT get: refunds, pricing, settings. Support
 * agents are the most-phished, highest-turnover role in any commerce business;
 * the ability to issue a refund to an arbitrary account is real money.
 */
export const ROLE_PERMISSIONS: Record<RoleKey, readonly Permission[]> = {
  [ROLE_KEYS.ADMINISTRATOR]: Object.values(P),

  [ROLE_KEYS.STORE_MANAGER]: [
    P.ORDER_READ, P.ORDER_APPROVE, P.ORDER_REJECT, P.ORDER_CANCEL,
    P.ORDER_REFUND, P.ORDER_FULFIL,
    P.PRODUCT_READ, P.PRODUCT_WRITE,
    P.INVENTORY_READ, P.INVENTORY_ADJUST,
    P.CUSTOMER_READ,
    P.MARKETING_READ, P.ANALYTICS_READ,
  ],

  [ROLE_KEYS.INVENTORY_MANAGER]: [
    P.ORDER_READ, P.ORDER_FULFIL,
    P.PRODUCT_READ,
    P.INVENTORY_READ, P.INVENTORY_ADJUST,
  ],

  [ROLE_KEYS.CUSTOMER_SUPPORT]: [
    P.ORDER_READ, P.ORDER_CANCEL,
    P.PRODUCT_READ,
    P.CUSTOMER_READ,
  ],

  [ROLE_KEYS.MARKETING_MANAGER]: [
    P.PRODUCT_READ,
    P.CONTENT_READ,
    P.MARKETING_READ, P.MARKETING_WRITE,
    P.ANALYTICS_READ,
  ],

  [ROLE_KEYS.CONTENT_MANAGER]: [
    P.PRODUCT_READ,
    P.CONTENT_READ, P.CONTENT_WRITE,
  ],
} as const;

/** Thrown when an authenticated principal lacks the required permission. */
export class ForbiddenError extends Error {
  readonly permission: Permission;
  constructor(permission: Permission) {
    super(`Missing permission: ${permission}`);
    this.name = "ForbiddenError";
    this.permission = permission;
  }
}

/** Thrown when there is no valid session at all. */
export class UnauthenticatedError extends Error {
  constructor() {
    super("Authentication required");
    this.name = "UnauthenticatedError";
  }
}

export interface AdminPrincipal {
  adminUserId: string;
  permissions: ReadonlySet<Permission>;
}

export function hasPermission(
  principal: AdminPrincipal | null,
  permission: Permission,
): boolean {
  return principal?.permissions.has(permission) ?? false;
}

/**
 * The guard. Throws rather than returning a boolean so that a forgotten `if`
 * cannot silently grant access — the failure mode of a missing check should be
 * a 500, never a 200.
 */
export function requirePermission(
  principal: AdminPrincipal | null,
  permission: Permission,
): asserts principal is AdminPrincipal {
  if (!principal) throw new UnauthenticatedError();
  if (!principal.permissions.has(permission)) throw new ForbiddenError(permission);
}

/** Resolve the effective permission set for a set of role keys (union). */
export function permissionsForRoles(roleKeys: readonly RoleKey[]): Set<Permission> {
  const set = new Set<Permission>();
  for (const key of roleKeys) {
    for (const perm of ROLE_PERMISSIONS[key]) set.add(perm);
  }
  return set;
}
