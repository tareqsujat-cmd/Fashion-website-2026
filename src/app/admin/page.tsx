/**
 * Protected admin landing page — a placeholder.
 *
 * Reaching this page proves only that a session *cookie* was present, because
 * that is all `src/proxy.ts` checks. Nothing here reads data yet. When the
 * dashboard is built (Phase 3), every query will go through the data-access
 * layer, which calls `requirePermission()` and rejects a forged cookie whose
 * digest matches no live session row.
 */
export default function AdminHome() {
  return (
    <section>
      <p className="font-sans-luxe text-[11px] uppercase tracking-luxe text-gold">
        Command Centre
      </p>
      <h1 className="mt-4 font-display text-4xl text-cream">Admin</h1>
      <p className="mt-4 max-w-xl text-sm leading-relaxed text-mist">
        Foundation only. Authentication, RBAC, sessions and the audit log are in
        place and tested; the dashboard, orders and inventory modules follow in
        later phases.
      </p>
    </section>
  );
}
