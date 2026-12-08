import { withDbContextScope } from "@/lib/db-context";
import { prisma } from "@/lib/prisma";
import { getActiveTenant } from "@/lib/tenant";
import { NextRequest, NextResponse } from "next/server";

/**
 * Removing a user here removes their membership of the *active tenant*, not
 * their login. The same person may still belong to other organisations, and
 * deleting the account globally from a tenant admin screen would be a
 * cross-tenant destructive action.
 */
export const DELETE = withDbContextScope(async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const active = await getActiveTenant();
  if (!active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (active.membership.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  const membership = await prisma.membership.findUnique({
    where: { tenantId_userId: { tenantId: active.tenant.id, userId: id } },
    select: { id: true, role: true },
  });
  if (!membership) {
    return NextResponse.json({ error: "Not a member of this organisation" }, { status: 404 });
  }

  // An organisation must always keep at least one admin.
  if (membership.role === "ADMIN") {
    const admins = await prisma.membership.count({
      where: { tenantId: active.tenant.id, role: "ADMIN" },
    });
    if (admins <= 1) {
      return NextResponse.json(
        { error: "Cannot remove the last admin of this organisation" },
        { status: 400 },
      );
    }
  }

  await prisma.membership.delete({ where: { id: membership.id } });
  return new NextResponse(null, { status: 204 });
});
