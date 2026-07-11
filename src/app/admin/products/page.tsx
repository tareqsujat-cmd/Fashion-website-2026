import Link from "next/link";
import { requireAdmin } from "@/server/auth/current";
import { listProducts } from "@/server/dal/products";
import { formatBdt } from "@/lib/money";
import AdminHeader from "../AdminHeader";

/**
 * Product list.
 *
 * A Server Component: the query runs on the server, through the data-access
 * layer, which calls requirePermission(PRODUCT_READ). A Content Manager who
 * types this URL directly gets a thrown ForbiddenError, not a page.
 *
 * Filters live in the URL (?q=&status=&page=), so a filtered view is
 * shareable, bookmarkable, and survives a refresh — and needs no client state.
 */
export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string; sort?: string }>;
}) {
  const { db, principal } = await requireAdmin();
  const sp = await searchParams;

  const status =
    sp.status === "active" || sp.status === "draft" || sp.status === "archived"
      ? sp.status
      : undefined;
  const sort =
    sp.sort === "stock" || sp.sort === "price" ? sp.sort : ("name" as const);

  const list = await listProducts(db, principal, {
    ...(sp.q ? { query: sp.q } : {}),
    ...(status ? { status } : {}),
    page: Number(sp.page ?? 1) || 1,
    sort,
  });

  const qs = (over: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { q: sp.q, status: sp.status, sort: sp.sort, ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/admin/products?${s}` : "/admin/products";
  };

  return (
    <>
      <AdminHeader db={db} principal={principal} />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-cream">Products</h1>
          <p className="mt-2 text-sm text-mist">
            {list.total} products · page {list.page} of {list.pageCount}
          </p>
        </div>

        {/* A plain GET form: no JavaScript, no client state, and the result is
            a real URL you can bookmark or send to someone. */}
        <form method="get" className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            name="q"
            defaultValue={sp.q ?? ""}
            placeholder="Search products"
            aria-label="Search products"
            className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm text-cream placeholder:text-ash focus:border-gold focus:outline-none"
          />
          <select
            name="status"
            defaultValue={sp.status ?? ""}
            aria-label="Filter by status"
            className="rounded-full border border-white/15 bg-noir px-4 py-2 font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-cream focus:border-gold focus:outline-none"
          >
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
          <select
            name="sort"
            defaultValue={sp.sort ?? "name"}
            aria-label="Sort products"
            className="rounded-full border border-white/15 bg-noir px-4 py-2 font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-cream focus:border-gold focus:outline-none"
          >
            <option value="name">Name</option>
            <option value="stock">Lowest stock</option>
            <option value="price">Highest price</option>
          </select>
          <button
            type="submit"
            className="rounded-full bg-cream px-5 py-2 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-noir hover:bg-gold"
          >
            Apply
          </button>
        </form>
      </div>

      <div className="mt-8 overflow-x-auto rounded-2xl border border-white/10">
        <table className="w-full min-w-[860px] border-collapse text-left">
          <caption className="sr-only">
            Products, with variant count, price, stock and status
          </caption>
          <thead>
            <tr className="border-b border-white/10 bg-white/[0.03]">
              <Th>Product</Th>
              <Th>Category</Th>
              <Th className="text-right">Variants</Th>
              <Th className="text-right">From</Th>
              <Th className="text-right">Stock</Th>
              <Th>Status</Th>
            </tr>
          </thead>
          <tbody>
            {list.rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-5 py-14 text-center text-sm text-mist">
                  No products match that search.
                </td>
              </tr>
            )}

            {list.rows.map((p) => {
              const available = p.onHand - p.reserved;
              return (
                <tr
                  key={p.id}
                  className="border-b border-white/5 transition-colors last:border-0 hover:bg-white/[0.03]"
                >
                  <td className="px-5 py-4">
                    <Link
                      href={`/admin/products/${p.slug}`}
                      className="font-display text-base text-cream hover:text-gold"
                    >
                      {p.name}
                    </Link>
                    <p className="mt-0.5 font-mono text-[10px] text-ash">
                      {p.brand ?? "—"}
                    </p>
                  </td>
                  <td className="px-5 py-4 text-sm text-mist">{p.category}</td>
                  <td className="px-5 py-4 text-right font-mono text-sm text-mist">
                    {p.variantCount}
                  </td>
                  <td className="px-5 py-4 text-right font-mono text-sm text-cream">
                    {formatBdt(p.priceMinor)}
                  </td>
                  <td className="px-5 py-4 text-right">
                    <span
                      className={`font-mono text-sm ${
                        available <= 0
                          ? "text-bordeaux-soft"
                          : p.lowStockVariants > 0
                            ? "text-gold"
                            : "text-cream"
                      }`}
                    >
                      {available}
                    </span>
                    {p.lowStockVariants > 0 && (
                      <p className="mt-0.5 text-[10px] text-gold">
                        {p.lowStockVariants} low
                      </p>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <StatusPill status={p.status} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {list.pageCount > 1 && (
        <nav aria-label="Pagination" className="mt-6 flex items-center justify-between">
          <PageLink
            href={qs({ page: String(list.page - 1) })}
            disabled={list.page <= 1}
          >
            ← Previous
          </PageLink>
          <span className="text-[11px] text-ash">
            Page {list.page} of {list.pageCount}
          </span>
          <PageLink
            href={qs({ page: String(list.page + 1) })}
            disabled={list.page >= list.pageCount}
          >
            Next →
          </PageLink>
        </nav>
      )}
    </>
  );
}

function Th({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <th
      scope="col"
      className={`px-5 py-3 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash ${className}`}
    >
      {children}
    </th>
  );
}

function StatusPill({ status }: { status: "draft" | "active" | "archived" }) {
  const styles = {
    active: "border-white/15 bg-white/5 text-cream",
    draft: "border-gold/30 bg-gold/10 text-gold",
    archived: "border-white/10 bg-transparent text-ash",
  } as const;
  return (
    <span
      className={`inline-flex rounded-full border px-3 py-1 font-sans-luxe text-[9px] uppercase tracking-wide-luxe ${styles[status]}`}
    >
      {status}
    </span>
  );
}

function PageLink({
  href,
  disabled,
  children,
}: {
  href: string;
  disabled: boolean;
  children: React.ReactNode;
}) {
  if (disabled) {
    return (
      <span className="cursor-not-allowed rounded-full border border-white/10 px-5 py-2 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash/40">
        {children}
      </span>
    );
  }
  return (
    <Link
      href={href}
      className="rounded-full border border-white/20 px-5 py-2 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-cream transition-colors hover:bg-cream hover:text-noir"
    >
      {children}
    </Link>
  );
}
