import PageHeader from "@/components/layout/page-header";
import { loadApplications } from "@/lib/application-data";
import { requirePageTenant } from "@/lib/page-guard";
import Board from "../jobs/[jobId]/Board";

export const metadata = {
  title: "Kanban",
};

/** Every application the signed-in recruiter can see, on one Board. */
export default async function KanbanPage() {
  const { session, active } = await requirePageTenant();
  const isAdmin = active.membership.role === "ADMIN";
  const currentUserId = session.user?.id;

  const applications = await loadApplications({
    tenantId: active.tenant.id,
    ownerId: !isAdmin && currentUserId ? currentUserId : undefined,
  });

  return (
    <div className="min-h-[89vh] bg-background">
      <main className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
        <PageHeader
          title="Kanban"
          description={`${applications.length} applications across all listings. Drag a card to move it.`}
        />
        <Board
          jobId="all"
          applications={applications}
          detailBase="/recruiter/applications"
        />
      </main>
    </div>
  );
}
