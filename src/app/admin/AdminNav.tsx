"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/**
 * Admin navigation.
 *
 * Links are filtered by permission, but that is a COURTESY, not a control: it
 * spares a Content Manager from clicking into a page that would only reject
 * them. The actual gate is `requirePermission()` in the data-access layer, which
 * runs on every query. Hiding a link is not access control — anyone can type a
 * URL.
 */
export interface NavItem {
  href: string;
  label: string;
}

export default function AdminNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Admin sections" className="flex flex-wrap gap-1">
      {items.map((item) => {
        const active =
          item.href === "/admin"
            ? pathname === "/admin"
            : pathname.startsWith(item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-full px-4 py-2 font-sans-luxe text-[10px] uppercase tracking-wide-luxe transition-colors",
              active
                ? "bg-cream text-noir"
                : "text-mist hover:bg-white/5 hover:text-cream",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
