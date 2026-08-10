import { requireAdmin } from "@/server/auth/current";
import { hasPermission, PERMISSIONS } from "@/server/auth/rbac";
import { getMusicConfig } from "@/server/dal/music";
import { getMusicLibrary } from "@/server/music/library";
import { Card, PageHeader } from "@/components/dash";
import AdminHeader from "../AdminHeader";
import MusicEditor from "./MusicEditor";

/**
 * Music — the house sound.
 *
 * Loads the library (whatever is in public/music) and the published settings,
 * then hands both to the editor. Nothing here writes: Publish and Reset are
 * server actions that re-check SETTINGS_WRITE, so the gate below is a courtesy
 * — an honest refusal instead of a 500 — never the control.
 */
export default async function MusicPage() {
  const { db, principal } = await requireAdmin();
  const canWrite = hasPermission(principal, PERMISSIONS.SETTINGS_WRITE);
  const [config, library] = await Promise.all([getMusicConfig(), getMusicLibrary()]);

  return (
    <>
      <AdminHeader db={db} principal={principal} />

      <PageHeader
        title="Music"
        subtitle="What the house plays, in what order, and which song opens the door. Songs come from public/music; choosing and arranging them happens here."
      />

      {canWrite ? (
        <MusicEditor initial={config} library={library} />
      ) : (
        <Card className="mt-8">
          <p className="text-sm text-mist">Your role does not include music settings.</p>
        </Card>
      )}
    </>
  );
}
