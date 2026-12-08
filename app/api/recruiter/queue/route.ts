import { withDbContextScope } from "@/lib/db-context";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getActiveTenant } from "@/lib/tenant";
import { NextResponse } from "next/server";

/**
 * Applications a recruiter should look at first: the New column,
 * highest AI score first. The AI score orders the list; it does not decide
 * anything.
 */
export const GET = withDbContextScope(async function GET() {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const active = await getActiveTenant();
  if (!active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const isAdmin = active.membership.role === "ADMIN";
  const currentUserId = session.user?.id;

  if (!isAdmin && !currentUserId) {
    return NextResponse.json(
      { error: "Session is stale. Please sign in again." },
      { status: 401 },
    );
  }

  const applications = await prisma.application.findMany({
    where: {
      tenantId: active.tenant.id,
      stage: "NEW",
      ...(!isAdmin && currentUserId ? { job: { is: { createdById: currentUserId } } } : {}),
    },
    orderBy: [{ evaluation: { score: "desc" } }, { appliedAt: "asc" }],
    take: 1000,
    select: {
      id: true,
      name: true,
      email: true,
      resumePath: true,
      appliedAt: true,
      stage: true,
      job: { select: { id: true, title: true } },
      reviewRequestedWithoutAi: true,
      evaluation: {
        select: {
          score: true,
          reasoning: true,
          findings: true,
          strengths: true,
          gaps: true,
          riskFactors: true,
          provider: true,
          model: true,
          evaluatorVersion: true,
        },
      },
    },
  });

  return NextResponse.json(applications);
});