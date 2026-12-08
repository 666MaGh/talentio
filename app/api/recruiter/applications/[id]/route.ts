import { withDbContextScope } from "@/lib/db-context";
import { auth } from "@/lib/auth";
import logger from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { moveStageSchema } from "@/lib/schemas";
import { getActiveTenant } from "@/lib/tenant";
import { NextRequest, NextResponse } from "next/server";

/**
 * Moves one Application to a Stage on the Board.
 *
 * Only a Recruiter moves an Application. The AI evaluation never calls this,
 * and moving an Application never sends an email — messaging is a separate,
 * explicit step.
 */
export const PATCH = withDbContextScope(async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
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

  const { id } = await params;

  const body = await req.json().catch(() => null);
  const validation = moveStageSchema.safeParse(body);
  if (!validation.success) {
    return NextResponse.json(
      { error: "Validation failed", details: validation.error.flatten() },
      { status: 400 },
    );
  }

  const application = await prisma.application.findFirst({
    where: { id, tenantId: active.tenant.id },
    select: {
      id: true,
      stage: true,
      job: { select: { createdById: true } },
    },
  });
  if (!application) {
    return NextResponse.json({ error: "Application not found" }, { status: 404 });
  }

  if (!isAdmin && application.job?.createdById !== currentUserId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (application.stage === validation.data.stage) {
    return NextResponse.json({ id: application.id, stage: application.stage });
  }

  // A new Stage is a new situation: to-dos dropped under the old one no longer apply.
  const [updated] = await prisma.$transaction([
    prisma.application.update({
      where: { id },
      data: { stage: validation.data.stage, stageChangedAt: new Date() },
      select: { id: true, stage: true },
    }),
    prisma.todoDismissal.deleteMany({ where: { applicationId: id } }),
  ]);

  logger.info(
    {
      applicationId: id,
      from: application.stage,
      to: updated.stage,
      reviewerId: session.user?.email,
    },
    "API: application stage changed",
  );

  return NextResponse.json(updated);
});