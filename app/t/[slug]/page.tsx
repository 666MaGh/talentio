import JobBoard from "@/components/job-board";
import { setDbContext } from "@/lib/db-context";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";

/**
 * Public job board for one tenant, addressed by its slug: /t/acme
 *
 * This is the canonical public URL for an organisation. The root page redirects
 * to the first tenant so a single-tenant deployment keeps working at "/".
 */
export default async function TenantJobBoardPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { slug } = await params;
  const { q } = await searchParams;

  const tenant = await prisma.tenant.findUnique({
    where: { slug },
    select: { id: true, name: true, slug: true, logoUrl: true, heroHeadline: true, heroImageUrl: true },
  });

  if (!tenant) notFound();
  setDbContext({ tenantId: tenant.id });

  return <JobBoard tenant={tenant} search={(q ?? "").trim()} />;
}