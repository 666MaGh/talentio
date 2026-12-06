import { auth } from "@/lib/auth";
import { getActiveTenant } from "@/lib/tenant";
import { NextResponse } from "next/server";

/**
 * Who is calling, for the routes that act on many Applications at once.
 * `ownerId` is set for a Recruiter, who only reaches listings they created,
 * and left out for an admin, who reaches the whole organisation.
 */
export async function authoriseRecruiter() {
  const session = await auth();
  const active = session ? await getActiveTenant() : null;
  if (!session || !active) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    } as const;
  }

  const isAdmin = active.membership.role === "ADMIN";
  const userId = session.user?.id;
  if (!isAdmin && !userId) {
    return {
      error: NextResponse.json(
        { error: "Session is stale. Please sign in again." },
        { status: 401 },
      ),
    } as const;
  }

  return {
    session,
    tenantId: active.tenant.id,
    tenantName: active.tenant.name,
    ownerId: isAdmin ? undefined : userId,
  } as const;
}
