import ListingPublication from "@/app/recruiter/ListingPublication";
import { publicationAccess } from "@/app/recruiter/publication-access";
import ApplyForm from "@/app/t/[slug]/jobs/[jobSlug]/ApplyForm";
import TenantTheme from "@/components/tenant-theme";
import { withDbContextScope } from "@/lib/db-context";
import { jobApplicationSelect } from "@/lib/job-application-select";
import { requirePageTenant } from "@/lib/page-guard";
import { prisma } from "@/lib/prisma";
import { sanitizeRichText } from "@/lib/sanitize-html";
import { notFound } from "next/navigation";

export default withDbContextScope(async function ListingPreview({
  params,
}: {
  params: Promise<{ jobId: string }>;
}) {
  const { jobId } = await params;
  const { session, active } = await requirePageTenant();
  const job = await prisma.job.findFirst({
    where: {
      id: jobId,
      tenantId: active.tenant.id,
      ...(active.membership.role === "ADMIN" ? {} : { createdById: session.user.id }),
    },
    select: { ...jobApplicationSelect, archivedAt: true, isActive: true },
  });
  if (!job) notFound();

  return (
    <TenantTheme color={active.tenant.primaryColor}>
      <ApplyForm
        job={{ ...job, description: sanitizeRichText(job.description) }}
        companySlug={active.tenant.slug}
        companyLogo={active.tenant.logoUrl}
        companyName={active.tenant.name}
        companyDescription={active.tenant.companyDescription}
        supportEmail={process.env.SUPPORT_EMAIL || "example-support@email.com"}
        requirements={job.requirements.filter((requirement) => !requirement.isCondition)}
        conditions={job.requirements.filter((requirement) => requirement.isCondition).map((condition) => ({
          requirementId: condition.id,
          text: condition.conditionText || condition.text,
        }))}
        previewAction={!job.archivedAt && (
          <ListingPublication id={job.id} published={job.isActive} access={publicationAccess(active, session.user.email)} />
        )}
        previewHref={`/recruiter/jobs/${job.id}/overview`}
      />
    </TenantTheme>
  );
});
