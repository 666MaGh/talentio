import { DEMO_TENANT_SLUG } from "@/lib/demo";
import { setDbContext } from "@/lib/db-context";
import { publicJobWhere } from "@/lib/job-visibility";
import { prisma } from "@/lib/prisma";
import { sanitizeRichText } from "@/lib/sanitize-html";
import { notFound } from "next/navigation";
import ApplyForm from "./ApplyForm";

/**
 * Public job detail and application form: /t/<tenantSlug>/jobs/<jobSlug>
 *
 * Both slugs are required. The tenant disambiguates the job, because job slugs
 * are only unique inside their own organisation.
 */
export default async function JobApplyPage({
  params,
}: {
  params: Promise<{ slug: string; jobSlug: string }>;
}) {
  const { slug: tenantSlug, jobSlug } = await params;

  const tenant = await prisma.tenant.findUnique({
    where: { slug: tenantSlug },
    select: { id: true, name: true, slug: true, logoUrl: true, companyDescription: true },
  });
  if (!tenant) notFound();
  setDbContext({ tenantId: tenant.id });

  const job = await prisma.job.findFirst({
    where: publicJobWhere({ tenantId: tenant.id, slug: jobSlug }),
    select: {
      id: true,
      title: true,
      description: true,
      location: true,
      salaryRange: true,
      startDate: true,
      createdAt: true,
      requirements: {
        orderBy: { order: "asc" },
        select: {
          id: true,
          text: true,
          kind: true,
          interpretation: true,
          isCondition: true,
          conditionText: true,
        },
      },
      screeningQuestions: {
        orderBy: { order: "asc" },
        select: {
          id: true,
          text: true,
          type: true,
          options: {
            orderBy: { order: "asc" },
            select: { id: true, text: true },
          },
        },
      },
    },
  });

  if (!job) {
    notFound();
  }

  const readableRequirements = job.requirements.filter(
    (requirement) => !requirement.isCondition,
  );
  const conditions = job.requirements.filter(
    (requirement) => requirement.isCondition,
  );

  const plainDescription = job.description.replace(/<[^>]*>/g, "").trim();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description: plainDescription,
    datePosted: job.createdAt instanceof Date ? job.createdAt.toISOString().split("T")[0] : new Date(job.createdAt).toISOString().split("T")[0],
    ...(job.salaryRange ? { salary: job.salaryRange } : {}),
    ...(job.location ? { jobLocation: { "@type": "Place", address: { "@type": "PostalAddress", addressLocality: job.location } } } : {}),
    ...(job.startDate ? { validThrough: job.startDate } : {}),
    hiringOrganization: {
      "@type": "Organization",
      name: tenant.name,
      ...(tenant.logoUrl ? { logo: tenant.logoUrl } : {}),
    },
  };

  const requirementsForForm = readableRequirements.length > 0
    ? readableRequirements.map((r) => ({ ...r, interpretation: r.interpretation ?? null }))
    : [];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <ApplyForm
        job={{ ...job, description: sanitizeRichText(job.description) }}
        companySlug={tenant.slug}
        companyLogo={tenant.logoUrl}
        companyName={tenant.name}
        companyDescription={tenant.companyDescription}
        applicationsOpen={tenant.slug !== DEMO_TENANT_SLUG}
        supportEmail={process.env.SUPPORT_EMAIL || "example-support@email.com"}
        requirements={requirementsForForm}
        conditions={conditions.map((condition) => ({
          requirementId: condition.id,
          text: condition.conditionText || condition.text,
        }))}
      />
    </>
  );
}