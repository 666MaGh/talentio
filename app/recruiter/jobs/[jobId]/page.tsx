import { withDbContextScope } from "@/lib/db-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { loadApplications } from "@/lib/application-data";
import { requirePageTenant } from "@/lib/page-guard";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { notFound } from "next/navigation";
import PageHeader from "@/components/layout/page-header";
import Board from "./Board";

export default withDbContextScope(async function JobBoardPage({
  params,
}: {
  params: Promise<{ jobId: string }>;
}) {
  const { session, active } = await requirePageTenant();

  const isAdmin = active.membership.role === "ADMIN";
  const currentUserId = session.user?.id;

  const { jobId } = await params;

  const job = await prisma.job.findFirst({
    where: {
      id: jobId,
      tenantId: active.tenant.id,
      ...(!isAdmin && currentUserId ? { createdById: currentUserId } : {}),
    },
    select: { id: true, title: true, location: true, isActive: true },
  });

  if (!job) notFound();

  const boardApplications = await loadApplications({
    tenantId: active.tenant.id,
    jobId,
  });

  return (
    <div className="min-h-[89vh] bg-background">
      <main className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
        <PageHeader
          title={
            <span className="flex flex-wrap items-center gap-2">
              {job.title}
              <Badge
                variant={job.isActive ? "default" : "secondary"}
                className="text-xs"
              >
                {job.isActive ? "Active" : "Inactive"}
              </Badge>
            </span>
          }
          description={
            <>
              {job.location && <>{job.location} · </>}
              {boardApplications.length}{" "}
              {boardApplications.length === 1 ? "application" : "applications"}
            </>
          }
          actions={
            <Button asChild variant="outline">
              <Link href={`/recruiter/jobs/${job.id}/overview`}>Listing details</Link>
            </Button>
          }
        />

        <Board
          jobId={job.id}
          applications={boardApplications}
          detailBase="/recruiter/applications"
        />
      </main>
    </div>
  );
});