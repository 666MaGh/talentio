import { publicationAccess } from "@/app/recruiter/publication-access";
import { withDbContextScope } from "@/lib/db-context";
import { notFound } from "next/navigation";
import { requirePageTenant } from "@/lib/page-guard";
import { prisma } from "@/lib/prisma";
import { sanitizeRichText } from "@/lib/sanitize-html";
import JobListingsSection from "./JobListingsSection";

const PAGE_SIZE = 10;

export default withDbContextScope(async function RecruiterPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string; add?: string; edit?: string }>;
}) {
  const { session, active } = await requirePageTenant();

  const isAdmin = active.membership.role === "ADMIN";
  const currentUserId = session.user?.id;

  const sp = await searchParams;
  const editId = typeof sp.edit === "string" ? sp.edit : undefined;
  const creating = !editId && sp.add === "1";
  const q = editId ? "" : (sp.q ?? "").trim();
  const listingStatus =
    !editId && (sp.status === "active" || sp.status === "inactive" || sp.status === "archived")
      ? sp.status
      : "all";
  const listingPage = editId ? 1 : Math.max(1, parseInt(sp.page ?? "1") || 1);

  const listingWhere = {
    tenantId: active.tenant.id,
    ...(editId ? { id: editId } : {}),
    ...(q
      ? { OR: [{ title: { contains: q } }, { location: { contains: q } }] }
      : {}),
    ...(listingStatus === "active"
      ? { isActive: true, archivedAt: null }
      : listingStatus === "inactive"
        ? { isActive: false, archivedAt: null }
        : listingStatus === "archived"
          ? { archivedAt: { not: null } }
          : { archivedAt: null }),
      ...(!isAdmin && currentUserId ? { createdById: currentUserId } : {}),
  };

  const [jobs, listingTotal] = await Promise.all([
    prisma.job.findMany({
      where: listingWhere,
      orderBy: { createdAt: "desc" },
      skip: (listingPage - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        location: true,
        salaryRange: true,
        publishedAt: true,
        expiresAt: true,
        startDate: true,
        isActive: true,
        archivedAt: true,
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
            order: true,
          },
        },
        _count: { select: { applications: true, screeningQuestions: true } },
      },
    }),
    prisma.job.count({ where: listingWhere }),
  ]);
  if (editId && jobs.length === 0) notFound();

  const safeJobs = jobs.map((job) => ({
    ...job,
    description: sanitizeRichText(job.description),
    publishedAt: job.publishedAt?.toISOString() ?? null,
    expiresAt: job.expiresAt?.toISOString() ?? null,
    archivedAt: job.archivedAt?.toISOString() ?? null,
  }));

  const listingTotalPages = Math.max(1, Math.ceil(listingTotal / PAGE_SIZE));

  return (
    <div className="min-h-[89vh] bg-background">
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
        <JobListingsSection
          key={editId ?? (creating ? "create" : "list")}
          editId={editId}
          creating={creating}
          listings={safeJobs}
          total={listingTotal}
          page={listingPage}
          totalPages={listingTotalPages}
          q={q}
          status={listingStatus}
          tenantSlug={active.tenant.slug}
          publicationAccess={publicationAccess(active, session.user.email)}
          trial={active.tenant.isTrial}
        />
      </main>
    </div>
  );
});

