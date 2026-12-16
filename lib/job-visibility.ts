import { publishingTenantWhere } from "./subscription-access";

/**
 * What makes a Job visible outside the recruiter app.
 *
 * A Job is public only while it is published and not archived. Archiving is how
 * a Recruiter retires a listing without deleting its Applications, so every
 * query that serves a Job to an Applicant builds its `where` with this helper.
 * A public route that writes its own conditions can reopen an archived listing
 * by forgetting one.
 */
export function publicJobWhere<T extends Record<string, unknown>>(where: T, now = new Date()) {
  return { ...where, isActive: true as const, archivedAt: null, tenant: publishingTenantWhere(now) };
}