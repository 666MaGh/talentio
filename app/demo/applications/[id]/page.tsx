import DemoApplicantView, {
  type ApplicantTab,
} from "@/components/demo/demo-applicant-view";
import DemoDocument from "@/components/demo/demo-document";
import { buildDemoStarts, loadDemoApplications } from "@/lib/demo-data";
import { getDemoTenant } from "@/lib/demo";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";

export const metadata = {
  title: "Demo — Applicant",
};

const TABS: ApplicantTab[] = ["summary", "cv", "cover-letter", "messages"];

/**
 * One applicant: summary, CV, cover letter and messages on a single page.
 * The tab can be chosen from the link (`?tab=cv`), so a CV link from the
 * Board or the list opens the right one.
 */
export default async function DemoApplicantPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const tenant = await getDemoTenant();
  if (!tenant) notFound();

  const { id } = await params;
  const { tab } = await searchParams;

  const [application] = await loadDemoApplications(tenant.id, {
    applicationId: id,
  });
  if (!application) notFound();

  const job = await prisma.application.findFirst({
    where: { id, tenantId: tenant.id },
    select: { jobId: true },
  });
  const starts = await buildDemoStarts(tenant.id, [id]);
  const initialTab = TABS.find((t) => t === tab) ?? "summary";

  return (
    <div className="min-h-[89vh] bg-background">
      <DemoApplicantView
        application={application}
        jobId={job?.jobId ?? null}
        starts={starts}
        initialTab={initialTab}
        cv={<DemoDocument id={id} kind="cv" />}
        coverLetter={<DemoDocument id={id} kind="cover-letter" />}
      />
    </div>
  );
}
