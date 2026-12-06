import PageHeader from "@/components/layout/page-header";
import { requirePageTenant } from "@/lib/page-guard";
import { prisma } from "@/lib/prisma";
import ApplicationsTable from "./ApplicationsTable";

export default async function AllApplicationsPage() {
  const { session, active } = await requirePageTenant();

  const isAdmin = active.membership.role === "ADMIN";
  const currentUserId = session.user?.id;

  const applications = await prisma.application.findMany({
    where: {
      tenantId: active.tenant.id,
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
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
        <PageHeader title="All Applications" />
        <ApplicationsTable applications={applications} />
      </main>
    </div>
  );
}
