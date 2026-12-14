import { DEMO_TENANT_SLUG } from "@/lib/demo";
import { isDemoAccountEmail } from "@/lib/demo-account";
import type { ActiveTenant } from "@/lib/tenant";

export function publicationAccess(active: ActiveTenant, email: string | null | undefined) {
  if (active.tenant.slug === DEMO_TENANT_SLUG || isDemoAccountEmail(email)) return "demo";
  if (!active.tenant.isTrial) return "enabled";
  return active.membership.role === "ADMIN" ? "choose-plan" : "ask-admin";
}

export type PublicationAccess = ReturnType<typeof publicationAccess>;
