import { auth } from "@/lib/auth";

/**
 * Super admins run the platform: they hold the OpenRouter key and set pricing
 * for every tenant. This is deliberately separate from the per-tenant ADMIN
 * role, which only governs one organisation.
 *
 * Configured with SUPER_ADMIN_EMAILS (comma-separated). Falls back to
 * SEED_ADMIN_EMAIL so a fresh install has exactly one super admin.
 */
export function superAdminEmails(): string[] {
  const raw = process.env.SUPER_ADMIN_EMAILS || process.env.SEED_ADMIN_EMAIL || "";
  return raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isSuperAdminEmail(email: string | null | undefined): boolean {
  return !!email && superAdminEmails().includes(email.toLowerCase());
}

/** The signed-in super admin's session, or null. */
export async function getSuperAdminSession() {
  const session = await auth();
  if (!session?.user?.id || !isSuperAdminEmail(session.user.email)) return null;
  return session;
}
