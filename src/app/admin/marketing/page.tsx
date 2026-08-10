import { desc } from "drizzle-orm";
import { requireAdmin } from "@/server/auth/current";
import { hasPermission, PERMISSIONS } from "@/server/auth/rbac";
import { campaigns } from "@/server/db/marketing";
import { audienceCount } from "@/server/marketing/send";
import { sendBudget } from "@/server/marketing/quota";
import { Card, PageHeader } from "@/components/dash";
import AdminHeader from "../AdminHeader";
import MarketingEditor from "./MarketingEditor";

/**
 * Marketing — campaigns to customers who asked to hear from you.
 *
 * The audience is computed here rather than stored, so the number on screen is
 * the number that will actually be mailed: someone who unsubscribes between a
 * draft being written and its being sent is gone from both.
 */
export default async function MarketingPage() {
  const { db, principal } = await requireAdmin();
  const canWrite = hasPermission(principal, PERMISSIONS.MARKETING_WRITE);

  if (!canWrite) {
    return (
      <>
        <AdminHeader db={db} principal={principal} />
        <PageHeader title="Marketing" subtitle="Campaigns to customers who opted in." />
        <Card className="mt-8">
          <p className="text-sm text-mist">Your role does not include marketing.</p>
        </Card>
      </>
    );
  }

  const [list, reach, budget] = await Promise.all([
    db.select().from(campaigns).orderBy(desc(campaigns.createdAt)).limit(25),
    audienceCount(db),
    sendBudget(db),
  ]);

  return (
    <>
      <AdminHeader db={db} principal={principal} />

      <PageHeader
        title="Marketing"
        subtitle="Write a campaign, send yourself a test, then send it to everyone who asked to hear from you. Order updates are separate and always go out."
      />

      <MarketingEditor initial={list} reach={reach} budget={budget} />
    </>
  );
}
