import DemoApplicationsList from "@/components/demo/demo-applications-list";
import PageHeader from "@/components/layout/page-header";
import { getDemoTenant } from "@/lib/demo";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";

function list(raw: string | undefined): string[] {
  try {
    const parsed = JSON.parse(raw ?? "[]");
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export const metadata = {
  title: "Demo — Applications",
};

/** Every application in the demo organisation, best score first. */
export default async function DemoApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<{ job?: string }>;
}) {
  const { job: jobFilter } = await searchParams;
  const tenant = await getDemoTenant();
  if (!tenant) notFound();

  const applications = await prisma.application.findMany({
    where: { tenantId: tenant.id },
    orderBy: [{ evaluation: { score: "desc" } }, { appliedAt: "desc" }],
    select: {
      id: true,
      name: true,
      email: true,
      stage: true,
      job: { select: { id: true, title: true } },
      evaluation: {
        select: {
          score: true,
          reasoning: true,
          strengths: true,
          gaps: true,
          evaluatorVersion: true,
          model: true,
          createdAt: true,
        },
      },
      coverLetterPath: true,
    },
  });

  return (
    <div className="min-h-[89vh] bg-background">
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
        <PageHeader
          title="All Applications"
          description={`${applications.length} applications across ${new Set(applications.map((a) => a.job?.id)).size} listings`}
        />
        <DemoApplicationsList
          initialJobId={jobFilter ?? null}
          rows={applications.map((a) => ({
            id: a.id,
            name: a.name,
            email: a.email,
            stage: a.stage,
            jobId: a.job?.id ?? null,
            jobTitle: a.job?.title ?? null,
            score: a.evaluation?.score ?? null,
            summary: a.evaluation?.reasoning,
            strengths: list(a.evaluation?.strengths),
            gaps: list(a.evaluation?.gaps),
            evaluated: a.evaluation
              ? `${a.evaluation.evaluatorVersion || "evaluator"} · ${a.evaluation.createdAt.toISOString().slice(0, 10)}`
              : undefined,
            model: a.evaluation?.model,
            hasCoverLetter: a.coverLetterPath !== null,
          }))}
        />
      </main>
    </div>
  );
}
