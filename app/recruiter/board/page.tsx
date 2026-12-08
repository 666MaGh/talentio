import { withDbContextScope } from "@/lib/db-context";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import PageHeader from "@/components/layout/page-header";
import { loadApplications } from "@/lib/application-data";
import { requirePageTenant } from "@/lib/page-guard";
import { prisma } from "@/lib/prisma";
import Board from "../jobs/[jobId]/Board";

export const metadata = {
  title: "Kanban",
};

/** Every application the signed-in recruiter can see, on one Board. */
export default withDbContextScope(async function KanbanPage({
  searchParams,
}: {
  searchParams: Promise<{ job?: string }>;
}) {
  const { session, active } = await requirePageTenant();
  const isAdmin = active.membership.role === "ADMIN";
  const currentUserId = session.user?.id;
  const { job: jobId } = await searchParams;

  const ownerScope = !isAdmin && currentUserId ? { createdById: currentUserId } : {};

  const [applications, jobs] = await Promise.all([
    loadApplications({
      tenantId: active.tenant.id,
      ownerId: !isAdmin && currentUserId ? currentUserId : undefined,
    }),
    prisma.job.findMany({
      where: { tenantId: active.tenant.id, ...ownerScope },
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true },
    }),
  ]);

  // A ?job= filter narrows the board to one listing. An unknown id is ignored.
  const selected = jobs.find((job) => job.id === jobId) ?? null;
  const visible = selected
    ? applications.filter((application) => application.jobId === selected.id)
    : applications;

  return (
    <div className="min-h-[89vh] bg-background">
      <main className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
        <PageHeader
          title="Kanban"
          description={`${visible.length} ${visible.length === 1 ? "application" : "applications"}${selected ? ` for ${selected.title}` : " across all listings"}. Drag a card to move it.`}
        />
        <form method="get" className="flex flex-wrap items-center gap-2">
          <NativeSelect name="job" defaultValue={selected?.id ?? ""} aria-label="Filter by listing">
            <option value="">All listings</option>
            {jobs.map((job) => (
              <option key={job.id} value={job.id}>
                {job.title}
              </option>
            ))}
          </NativeSelect>
          <Button type="submit">Filter</Button>
        </form>
        <Board
          jobId={selected?.id ?? "all"}
          applications={visible}
          detailBase="/recruiter/applications"
        />
      </main>
    </div>
  );
});