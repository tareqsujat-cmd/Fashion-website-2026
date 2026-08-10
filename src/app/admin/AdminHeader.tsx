import { eq } from "drizzle-orm";
import { adminUsers } from "@/server/db/schema";
import { PERMISSIONS, hasPermission } from "@/server/auth/rbac";
import type { AdminPrincipal } from "@/server/auth/rbac";
import type { Database } from "@/server/db/client";
import { logoutAction } from "./login/actions";
import AdminNav from "./AdminNav";
import type { NavItem } from "./AdminNav";

/**
 * Shared admin header: identity, section nav, sign out.
 *
 * Nav links are filtered by permission so an Inventory Manager is not invited
 * into pages that would reject them. That is courtesy, not security — the real
 * gate is requirePermission() inside the data-access layer, which runs on every
 * query regardless of which URL was typed.
 */
export default async function AdminHeader({
  db,
  principal,
}: {
  db: Database;
  principal: AdminPrincipal;
}) {
  const rows = await db
    .select({ name: adminUsers.name, email: adminUsers.email })
    .from(adminUsers)
    .where(eq(adminUsers.id, principal.adminUserId))
    .limit(1);
  const me = rows[0];

  const items: NavItem[] = [{ href: "/admin", label: "Overview" }];
  if (hasPermission(principal, PERMISSIONS.ORDER_READ)) {
    items.push({ href: "/admin/orders", label: "Orders" });
  }
  if (hasPermission(principal, PERMISSIONS.PRODUCT_READ)) {
    items.push({ href: "/admin/products", label: "Products" });
  }
  if (hasPermission(principal, PERMISSIONS.INVENTORY_READ)) {
    items.push({ href: "/admin/inventory", label: "Inventory" });
  }
  if (hasPermission(principal, PERMISSIONS.MARKETING_WRITE)) {
    items.push({ href: "/admin/marketing", label: "Marketing" });
  }
  if (hasPermission(principal, PERMISSIONS.SETTINGS_WRITE)) {
    items.push({ href: "/admin/appearance", label: "Appearance" });
    items.push({ href: "/admin/music", label: "Music" });
  }

  return (
    <header className="mb-10 flex flex-wrap items-center justify-between gap-6 border-b border-white/10 pb-6">
      <div className="flex flex-wrap items-center gap-6">
        <div>
          <p className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">
            Tareq and Co
          </p>
          <p className="mt-1 font-display text-xl text-cream">
            {me?.name ?? "Administrator"}
          </p>
        </div>
        <AdminNav items={items} />
      </div>

      <div className="flex items-center gap-4">
        <span className="hidden text-[11px] text-ash sm:inline">{me?.email}</span>
        <form action={logoutAction}>
          <button
            type="submit"
            className="rounded-full border border-white/20 px-5 py-2 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-cream transition-colors hover:bg-cream hover:text-noir"
          >
            Sign out
          </button>
        </form>
      </div>
    </header>
  );
}
