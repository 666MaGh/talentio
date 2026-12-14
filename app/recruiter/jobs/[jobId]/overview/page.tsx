import { publicationAccess } from "@/app/recruiter/publication-access";
import { withDbContextScope } from "@/lib/db-context";
import DuplicateListing from "@/app/recruiter/DuplicateListing";
import ListingArchive from "@/app/recruiter/ListingArchive";
import ListingPublication from "@/app/recruiter/ListingPublication";
import PageHeader from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requirePageTenant } from "@/lib/page-guard";
import { prisma } from "@/lib/prisma";
import { sanitizeRichText } from "@/lib/sanitize-html";
import { STAGE_LABELS, STAGE_VALUES } from "@/lib/stages";
import { CaretLeftIcon, KanbanIcon } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { notFound } from "next/navigation";
import CopyPublicLink from "./CopyPublicLink";

const day = (date: Date): string =>
  date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

function Section({ title, children }: { title: string; children: React.ReactNode }): React.ReactElement {
  return (
    <Card className="gap-4">
      <h2 className="text-base font-semibold">{title}</h2>
      {children}
    </Card>
  );
}

function List({ title, items }: { title: string; items: string[] }): React.ReactElement | null {
  if (items.length === 0) return null;
  return (
    <div className="flex flex-col gap-1">
      <h3 className="text-sm font-semibold text-muted-foreground">{title}</h3>
      <ul className="list-disc pl-5 text-base">
        {items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

/**
 * One listing at a glance: what was advertised, what is asked, and where its
 * applications stand.
 */
export default withDbContextScope(async function JobOverviewPage({
  params,
}: {
  params: Promise<{ jobId: string }>;
}): Promise<React.ReactElement> {
  const { session, active } = await requirePageTenant();
  const isAdmin = active.membership.role === "ADMIN";
  const currentUserId = session.user?.id;
  const { jobId } = await params;

  // Inactive listings are shown too: their applications are still being handled.
  const job = await prisma.job.findFirst({
    where: {
      id: jobId,
      tenantId: active.tenant.id,
      ...(!isAdmin && currentUserId ? { createdById: currentUserId } : {}),
    },
    select: {
      id: true,
      slug: true,
      title: true,
      description: true,
      location: true,
      salaryRange: true,
      startDate: true,
      publishedAt: true,
      expiresAt: true,
      createdAt: true,
      isActive: true,
      archivedAt: true,
      requirements: {
        orderBy: { order: "asc" },
        select: { text: true, kind: true, isCondition: true, conditionText: true },
      },
      screeningQuestions: {
        orderBy: { order: "asc" },
        select: { id: true, text: true, options: { orderBy: { order: "asc" }, select: { id: true, text: true } } },
      },
    },
  });
  if (!job) notFound();

  const stages = await prisma.application.groupBy({
    by: ["stage"],
    where: { tenantId: active.tenant.id, jobId: job.id },
    _count: { _all: true },
  });
  const total = stages.reduce((sum, row) => sum + row._count._all, 0);
  const inStage = new Map<string, number>(stages.map((row) => [row.stage, row._count._all]));

  const facts: [string, string | null][] = [
    ["Location", job.location],
    ["Salary", job.salaryRange],
    ["Start date", job.startDate],
    ["Created", day(job.createdAt)],
    ["Published", job.publishedAt && day(job.publishedAt)],
    ["Expires", job.expiresAt && day(job.expiresAt)],
  ];
  const requirements = job.requirements.filter((r) => !r.isCondition);

  return (
    <div className="min-h-[89vh] bg-background">
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
        <Button asChild variant="ghost" className="-ml-2 w-fit text-muted-foreground hover:text-foreground">
          <Link href="/recruiter">
            <CaretLeftIcon data-icon="inline-start" />
            All listings
          </Link>
        </Button>

        <PageHeader
          title={
            <span className="flex flex-wrap items-center gap-2">
              {job.title}
              <Badge
                variant={job.isActive && !job.archivedAt ? "default" : "secondary"}
                className="text-xs"
              >
                {job.archivedAt
                  ? "Archived"
                  : job.isActive
                    ? "Published"
                    : "Unpublished"}
              </Badge>
            </span>
          }
          description={
            job.archivedAt
              ? "Archived listings stay closed to applicants. Restore it to publish again."
              : job.isActive
                ? undefined
                : "The public page is closed to applicants."
          }
          actions={
            <>
              <Button asChild variant="outline">
                <Link href={`/recruiter?edit=${encodeURIComponent(job.id)}`}>Edit listing</Link>
              </Button>
              {!job.archivedAt && (
                <ListingPublication id={job.id} published={job.isActive} access={publicationAccess(active, session.user.email)} />
              )}
              <Button asChild variant="outline">
                <Link href={`/recruiter/jobs/${job.id}/preview`}>Preview listing</Link>
              </Button>
              <ListingArchive id={job.id} archived={Boolean(job.archivedAt)} />
              <DuplicateListing id={job.id} title={job.title} withLabel />
              <Button asChild variant="outline">
                <Link href={`/recruiter/jobs/${job.id}`}>
                  <KanbanIcon data-icon="inline-start" />
                  Open board
                </Link>
              </Button>
              {job.isActive && !job.archivedAt && (
                <CopyPublicLink
                  path={`/t/${encodeURIComponent(active.tenant.slug)}/jobs/${encodeURIComponent(job.slug)}`}
                />
              )}
            </>
          }
        />

        <Section title={`Applications (${total})`}>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {STAGE_VALUES.map((stage) => (
              <div key={stage} className="box-in flex flex-col border p-3">
                <dt className="text-sm text-muted-foreground">{STAGE_LABELS[stage]}</dt>
                <dd className="font-mono text-2xl font-bold tabular-nums">{inStage.get(stage) ?? 0}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section title="Details">
          <dl className="grid gap-4 sm:grid-cols-3">
            {facts.map(([label, value]) =>
              value ? (
                <div key={label} className="flex flex-col">
                  <dt className="text-sm text-muted-foreground">{label}</dt>
                  <dd className="text-base">{value}</dd>
                </div>
              ) : null,
            )}
          </dl>
        </Section>

        <Section title="Job description">
          <div
            className="prose dark:prose-invert max-w-none text-foreground"
            dangerouslySetInnerHTML={{ __html: sanitizeRichText(job.description) }}
          />
        </Section>

        <Section title="Requirements">
          {job.requirements.length === 0 && (
            <p className="text-sm text-muted-foreground">No requirements set.</p>
          )}
          <List title="Must have" items={requirements.filter((r) => r.kind === "MUST").map((r) => r.text)} />
          <List title="Nice to have" items={requirements.filter((r) => r.kind === "NICE").map((r) => r.text)} />
          <List
            title="Asked as yes or no"
            items={job.requirements.filter((r) => r.isCondition).map((r) => r.conditionText || r.text)}
          />
        </Section>

        {job.screeningQuestions.length > 0 && (
          <Section title="Screening questions">
            {job.screeningQuestions.map((question) => (
              <div key={question.id} className="flex flex-col gap-1">
                <h3 className="text-base font-medium">{question.text}</h3>
                <ul className="list-disc pl-5 text-base text-muted-foreground">
                  {question.options.map((option) => (
                    <li key={option.id}>{option.text}</li>
                  ))}
                </ul>
              </div>
            ))}
          </Section>
        )}
      </main>
    </div>
  );
});
