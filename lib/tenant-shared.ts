/**
 * Client-safe tenant types and constants.
 *
 * Kept apart from lib/tenant.ts because that module imports next/headers and
 * the Prisma client, neither of which can be bundled into a client component.
 */

export const TENANT_COOKIE = "talentio_tenant";

/** A tenant the signed-in user belongs to, for the switcher. */
export interface TenantOption {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  role: string;
}