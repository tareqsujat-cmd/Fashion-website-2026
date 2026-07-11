import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/server/auth/current";
import { getProductDetail } from "@/server/dal/products";
import { formatBdt } from "@/lib/money";
import AdminHeader from "../../AdminHeader";

/**
 * A product and every one of its sellable variants.
 *
 * This is the view that makes the variant model concrete: each row is a real
 * garment in a real size and colour, with its own SKU, its own price and its
 * own stock. The old model could not express any of that — it held `sizes[]`
 * and `colors[]` as separate lists, so "Medium in Camel" had no identity and
 * therefore could not be counted, reserved, or sold without overselling.
 */
export default async function AdminProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { db, principal } = await requireAdmin();
  const { slug } = await params;

  const product = await getProductDetail(db, principal, slug);
  if (!product) notFound();

  const totalOnHand = product.variants.reduce((n, v) => n + v.onHand, 0);
  const totalReserved = product.variants.reduce((n, v) => n + v.reserved, 0);

  return (
    <>
      <AdminHeader db={db} principal={principal} />

      <Link
        href="/admin/products"
        className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash hover:text-cream"
      >
        ← All products
      </Link>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-cream">{product.name}</h1>
          <p className="mt-2 text-sm text-mist">
            {product.brand ?? "—"} · {product.category} ·{" "}
            <span className="font-mono text-xs text-ash">/{product.slug}</span>
          </p>
        </div>
        <div className="text-right">
          <p className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
            Total stock
          </p>
          <p className="mt-1 font-display text-2xl text-cream">
            {totalOnHand - totalReserved}
            <span className="ml-2 text-sm text-ash">
              available of {totalOnHand}
            </span>
          </p>
        </div>
      </div>

      {product.description && (
        <p className="mt-6 max-w-2xl text-sm leading-relaxed text-mist">
          {product.description}
        </p>
      )}

      <h2 className="mt-12 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
        Variants ({product.variants.length})
      </h2>

      <div className="mt-4 overflow-x-auto rounded-2xl border border-white/10">
        <table className="w-full min-w-[760px] border-collapse text-left">
          <caption className="sr-only">
            Every sellable variant, with SKU, price and stock
          </caption>
          <thead>
            <tr className="border-b border-white/10 bg-white/[0.03]">
              <Th>SKU</Th>
              <Th>Size</Th>
              <Th>Colour</Th>
              <Th className="text-right">Price</Th>
              <Th className="text-right">On hand</Th>
              <Th className="text-right">Reserved</Th>
              <Th className="text-right">Available</Th>
            </tr>
          </thead>
          <tbody>
            {product.variants.map((v) => {
              const available = v.onHand - v.reserved;
              const low = available > 0 && available <= v.safetyStock;
              return (
                <tr
                  key={v.id}
                  className="border-b border-white/5 last:border-0 hover:bg-white/[0.03]"
                >
                  <td className="px-5 py-3 font-mono text-xs text-cream">{v.sku}</td>
                  <td className="px-5 py-3 text-sm text-mist">{v.size}</td>
                  <td className="px-5 py-3">
                    <span className="inline-flex items-center gap-2 text-sm text-mist">
                      <span
                        aria-hidden
                        className="h-3 w-3 rounded-full ring-1 ring-white/20"
                        style={{ backgroundColor: v.colorHex }}
                      />
                      {v.colorName}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-sm text-cream">
                    {formatBdt(v.priceMinor)}
                    {v.compareAtMinor && (
                      <span className="ml-2 text-[10px] text-ash line-through">
                        {formatBdt(v.compareAtMinor)}
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-sm text-mist">
                    {v.onHand}
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-sm text-mist">
                    {v.reserved}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <span
                      className={`font-mono text-sm ${
                        available <= 0
                          ? "text-bordeaux-soft"
                          : low
                            ? "text-gold"
                            : "text-cream"
                      }`}
                    >
                      {available}
                    </span>
                    {available <= 0 && (
                      <p className="text-[10px] text-bordeaux-soft">out</p>
                    )}
                    {low && <p className="text-[10px] text-gold">low</p>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="mt-6 max-w-2xl text-[11px] leading-relaxed text-ash">
        Available = on hand − reserved. Postgres enforces{" "}
        <code className="font-mono text-fog">reserved ≤ on_hand</code> as a CHECK
        constraint, so no code path — however buggy — can oversell a garment.
        Editing prices and adjusting stock arrive with the order pipeline.
      </p>
    </>
  );
}

function Th({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <th
      scope="col"
      className={`px-5 py-3 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash ${className}`}
    >
      {children}
    </th>
  );
}
