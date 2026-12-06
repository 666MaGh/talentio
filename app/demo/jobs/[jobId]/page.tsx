import DemoBoard from "@/components/demo/demo-board";
import PageHeader from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buildDemoStarts, loadDemoApplications } from "@/lib/demo-data";
import { getDemoTenant } from "@/lib/demo";
import { prisma } from "@/lib/prisma";
import { CaretLeftIcon } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { notFound } from "next/navigation";

export const metadata = {
  title: "Demo — Applications",
};

/**
 * The job board as a recruiter sees it: the real Board component, fed from the
 * seeded demo organisation. Moves and messages stay in the visitor's browser.
 */
export default async function DemoJobPage({
  params,
}: {
  params: Promise<{ jobId: string }>;
}) {
  const tenant = await getDemoTenant();
  if (!tenant) notFound();

  const { jobId } = await params;

  const job = await prisma.job.findFirst({
    where: { id: jobId, tenantId: tenant.id },
    select: { id: true, title: true, location: true, isActive: true },
  });
  if (!job) notFound();

  const boardApplications = await loadDemoApplications(tenant.id, { jobId });
  const starts = await buildDemoStarts(
    tenant.id,
    boardApplications.map((a) => a.id),
  );

  return (
    <div className="min-h-[89vh] bg-background">
      <main className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
        <Button
          asChild
          variant="ghost"
          className="-ml-2 w-fit text-muted-foreground hover:text-foreground"
        >
          <Link href="/demo/listings">
            <CaretLeftIcon data-icon="inline-start" />
            All listings
          </Link>
        </Button>

        <PageHeader
          title={
            <span className="flex flex-wrap items-center gap-2">
              {job.title}
              <Badge variant={job.isActive ? "default" : "secondary"} className="text-xs">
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
        />

        <DemoBoard
          jobId={job.id}
          applications={boardApplications}
          starts={starts}
        />
      </main>
    </div>
  );
}
