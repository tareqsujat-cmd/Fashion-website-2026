import { requireAdmin } from "@/server/auth/current";
import { hasPermission, PERMISSIONS } from "@/server/auth/rbac";
import { getActiveTheme } from "@/server/dal/theme";
import { Card, PageHeader } from "@/components/dash";
import AdminHeader from "../AdminHeader";
import AppearanceEditor from "./AppearanceEditor";

/**
 * Appearance — the theme control room.
 *
 * The page loads the live theme and hands it to the editor as a starting
 * point. Nothing here writes: Publish and Reset are server actions that
 * re-check SETTINGS_WRITE in the data-access layer, so the gate below is a
 * courtesy (a support agent who types the URL sees an honest refusal instead
 * of a 500), never the control.
 */
export default async function AppearancePage() {
  const { db, principal } = await requireAdmin();
  const canWrite = hasPermission(principal, PERMISSIONS.SETTINGS_WRITE);
  const theme = await getActiveTheme();

  return (
    <>
      <AdminHeader db={db} principal={principal} />

      <PageHeader
        title="Appearance"
        subtitle="The living background and colour of the whole storefront. Adjust it here, watch it in the preview, and publish when it feels right — customers see nothing until you do."
      />

      {canWrite ? (
        <AppearanceEditor initial={theme} />
      ) : (
        <Card className="mt-8">
          <p className="text-sm text-mist">
            Your role does not include appearance settings.
          </p>
        </Card>
      )}
    </>
  );
}
