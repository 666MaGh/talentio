import { prisma } from "@/lib/prisma";

/**
 * The organisation behind the public demo.
 *
 * It is a normal tenant — the only difference is that its slug is stable, its
 * contents are seeded (scripts/seed-demo.ts), and it has exactly one member:
 * the published demo account (lib/demo-account.ts). Anyone can browse its
 * public job board at /t/demo, and /demo signs a visitor in as that account so
 * they can walk the real application.
 */
export const DEMO_TENANT_SLUG = "demo";

export async function getDemoTenant() {
  return prisma.tenant.findUnique({
    where: { slug: DEMO_TENANT_SLUG },
    select: { id: true, name: true, slug: true, logoUrl: true, primaryColor: true },
  });
}

/**
 * True when a tenant is the demo organisation.
 *
 * The demo is open to everyone, so the work that costs money or reaches the
 * outside world is refused for it wherever it starts: scoring (lib/ai.ts) and
 * mail (lib/email.ts), including the runs a queue or a cron begins, which no
 * session-based check can see.
 */
export async function isDemoTenantId(tenantId: string | null | undefined): Promise<boolean> {
  if (!tenantId) return false;
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { slug: true },
  });
  return tenant?.slug === DEMO_TENANT_SLUG;
}

/** True when an application belongs to the demo organisation. */
export async function isDemoApplication(
  applicationId: string | null | undefined,
): Promise<boolean> {
  if (!applicationId) return false;
  const application = await prisma.application.findUnique({
    where: { id: applicationId },
    select: { tenant: { select: { slug: true } } },
  });
  return application?.tenant.slug === DEMO_TENANT_SLUG;
}