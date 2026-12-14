import { hasPublishingAccess, subscriptionAccessSelect } from "@/lib/subscription-access";
import { cookies } from "next/headers";
import { auth } from "@/lib/auth";
import { updateDbContext } from "@/lib/db-context";
import { prisma } from "@/lib/prisma";
import { TENANT_COOKIE, type TenantOption } from "@/lib/tenant-shared";

export { TENANT_COOKIE };
export type { TenantOption };

/**
 * Multi-tenant resolution.
 *
 * A user can belong to several tenants with a different role in each, so the
 * role on the user row is not authoritative — the role on the Membership is.
 * The "active" tenant is the one the user is currently working in, held in a
 * cookie so switching does not require signing in again.
 *
 * Every query that touches tenant-owned data must be scoped with one of the
 * helpers below. There is no database-level row security here (SQLite), so the
 * isolation is enforced in application code and nowhere else.
 */

export interface ActiveTenant {
  tenant: {
    id: string;
    name: string;
    slug: string;
    isTrial: boolean;
    logoUrl: string | null;
    primaryColor: string | null;
    companyDescription: string | null;
    heroHeadline: string | null;
    toneDescription: string | null;
  };
  membership: {
    id: string;
    role: string;
  };
}

/**
 * The user's memberships, newest tenant first. Returns an empty array when
 * nobody is signed in or the session user no longer exists.
 */
export async function listMyTenants(): Promise<TenantOption[]> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return [];

  const memberships = await prisma.membership.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      role: true,
      tenant: { select: { id: true, name: true, slug: true, logoUrl: true } },
    },
  });

  return memberships.map((m) => ({
    id: m.tenant.id,
    name: m.tenant.name,
    slug: m.tenant.slug,
    logoUrl: m.tenant.logoUrl,
    role: m.role,
  }));
}

/**
 * The tenant the user is currently working in.
 *
 * Resolution order: the cookie, if it names a tenant the user still belongs to;
 * otherwise the user's first membership. A cookie pointing at a tenant the user
 * was removed from is ignored rather than trusted.
 */
export async function getActiveTenant(): Promise<ActiveTenant | null> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;

  // Every query this request runs from now on is scoped: first to the user
  // (the membership lookup needs it), then to the chosen tenant.
  // The scope opened around the request handler is mutated in place: first to
  // the user (the membership lookup needs it), then to the chosen tenant.
  updateDbContext({ userId });

  const memberships = await prisma.membership.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      role: true,
      tenant: {
        select: { id: true, name: true, slug: true, logoUrl: true, primaryColor: true, companyDescription: true, heroHeadline: true, toneDescription: true, ...subscriptionAccessSelect },
      },
    },
  });
  if (memberships.length === 0) return null;

  const cookieStore = await cookies();
  const requested = cookieStore.get(TENANT_COOKIE)?.value;
  const chosen =
    memberships.find((m) => m.tenant.id === requested) ?? memberships[0];
  updateDbContext({ tenantId: chosen.tenant.id });

  return { tenant: { ...chosen.tenant, isTrial: !hasPublishingAccess(chosen.tenant) }, membership: { id: chosen.id, role: chosen.role } };
}

/** Like getActiveTenant but throws when there is none. For routes and pages. */
export async function requireActiveTenant(): Promise<ActiveTenant> {
  const active = await getActiveTenant();
  if (!active) throw new UnauthorizedTenantError();
  return active;
}

export class UnauthorizedTenantError extends Error {
  constructor() {
    super("No tenant is active for this user.");
    this.name = "UnauthorizedTenantError";
  }
}

/** True when the active membership carries the given role. */
export function hasRole(active: ActiveTenant, ...roles: string[]): boolean {
  return roles.includes(active.membership.role);
}

/**
 * A Prisma `where` fragment that restricts a query to one tenant.
 * Always spread this into list queries on tenant-owned models.
 */
export function inTenant(tenantId: string): { tenantId: string } {
  return { tenantId };
}

/**
 * The tenant for a public (unauthenticated) page, looked up by its URL slug.
 * Used by the public job board and the application form.
 */
export async function getTenantBySlug(slug: string) {
  return prisma.tenant.findUnique({
    where: { slug },
    select: { id: true, name: true, slug: true, logoUrl: true, primaryColor: true },
  });
}

/**
 * Switch the active tenant. Only succeeds for a tenant the user actually
 * belongs to — the cookie is never trusted on its own.
 */
export async function setActiveTenant(tenantId: string): Promise<boolean> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return false;

  updateDbContext({ userId });

  const membership = await prisma.membership.findUnique({
    where: { tenantId_userId: { tenantId, userId } },
    select: { id: true },
  });
  if (!membership) return false;

  const cookieStore = await cookies();
  cookieStore.set(TENANT_COOKIE, tenantId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return true;
}