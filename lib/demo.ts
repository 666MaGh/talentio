import { prisma } from "@/lib/prisma";

/**
 * The organisation behind the public demo.
 *
 * It is a normal tenant — the only difference is that its slug is stable and
 * its contents are seeded (scripts/seed-demo.ts). Anyone can browse its public
 * job board at /t/demo, and /demo renders a read-only view of its recruiter
 * dashboard without requiring a login.
 */
export const DEMO_TENANT_SLUG = "demo";

export async function getDemoTenant() {
  return prisma.tenant.findUnique({
    where: { slug: DEMO_TENANT_SLUG },
    select: { id: true, name: true, slug: true, logoUrl: true, primaryColor: true },
  });
}