import { withDbContextScope } from "@/lib/db-context";
import { Button } from "@/components/ui/button";
import PageHeader from "@/components/layout/page-header";
import { requirePageTenant } from "@/lib/page-guard";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import ApplicationsTable from "./ApplicationsTable";

export default withDbContextScope(async function AllApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<{ job?: string }>;
}) {
  const { session, active } = await requirePageTenant();

  const isAdmin = active.membership.role === "ADMIN";
  const currentUserId = session.user?.id;
  const { job: jobId } = await searchParams;

  // A ?job= filter scopes the list to one listing, and only to a listing the
  // recruiter may see. An unknown or forbidden id falls back to the full list.
  const job = jobId
    ? await prisma.job.findFirst({
        where: {
          id: jobId,
          tenantId: active.tenant.id,
          ...(!isAdmin && currentUserId ? { createdById: currentUserId } : {}),
        },
        select: { id: true, title: true },
      })
    : null;

  const applications = await prisma.application.findMany({
    where: {
      tenantId: active.tenant.id,
      ...(job ? { jobId: job.id } : {}),
      ...(!isAdmin && currentUserId
        ? { job: { is: { createdById: currentUserId } } }
        : {}),
    },
    orderBy: { appliedAt: "desc" },
    select: {
      id: true,
      name: true,
      email: true,
      stage: true,
      appliedAt: true,
      reviewRequestedWithoutAi: true,
      resumePath: true,
      coverLetterPath: true,
      job: { select: { id: true, title: true } },
      evaluation: {
        select: {
          score: true,
          reasoning: true,
          findings: true,
          strengths: true,
          gaps: true,
          riskFactors: true,
          provider: true,
          model: true,
          evaluatorVersion: true,
          createdAt: true,
        },
      },
    },
  });

  return (
    <div className="min-h-[89vh] bg-background">
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
        <PageHeader
          title="All Applications"
          description={
            job ? (
              <span className="flex flex-wrap items-center gap-2">
                Filtered to
                <span className="font-medium text-foreground">{job.title}</span>
                <Button asChild variant="ghost">
                  <Link href="/recruiter/all">Clear filter</Link>
                </Button>
              </span>
            ) : undefined
          }
        />
        <ApplicationsTable applications={applications} />
      </main>
    </div>
  );
});