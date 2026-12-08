import { auth } from "@/lib/auth";
import logger from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { requirementsSchema } from "@/lib/schemas";
import { runWithDbContext, withDbContextScope } from "@/lib/db-context";
import { getActiveTenant } from "@/lib/tenant";
import type { Session } from "next-auth";
import { NextRequest, NextResponse } from "next/server";

async function getCurrentDbUser(session: Session | null) {
  const email = session?.user?.email;
  if (!email) return null;
  return prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
}

/**
 * Replaces a Job's Requirements.
 *
 * Requirements are the unit the AI score is built from, so they are edited as
 * a set rather than patched one at a time. Existing Evaluations keep the
 * requirement text in their findings snapshot and remain readable.
 */
export const PUT = withDbContextScope(async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const currentUser = await getCurrentDbUser(session);
  if (!currentUser) {
    return NextResponse.json(
      { error: "Session is stale. Please sign in again." },
      { status: 401 },
    );
  }

  const active = await getActiveTenant();
  if (!active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const existing = await prisma.job.findFirst({
    where: { id, tenantId: active.tenant.id },
    select: { id: true, createdById: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (active.membership.role !== "ADMIN" && existing.createdById !== currentUser.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const validation = requirementsSchema.safeParse(
    Array.isArray(body) ? body : (body?.requirements ?? null),
  );
  if (!validation.success) {
    return NextResponse.json(
      { error: "Validation failed", details: validation.error.flatten() },
      { status: 400 },
    );
  }

  const requirements = validation.data.map((requirement, index) => ({
    jobId: id,
    text: requirement.text,
    kind: requirement.kind,
    interpretation: requirement.interpretation ?? "",
    isCondition: requirement.isCondition ?? false,
    conditionText:
      requirement.isCondition && requirement.conditionText
        ? requirement.conditionText
        : requirement.text,
    order: index,
  }));

  // The transaction client is pinned by the engine outside the request's
  // async chain; the context is re-entered around it explicitly.
  await runWithDbContext({ tenantId: active.tenant.id }, () =>
    prisma.$transaction(async (tx) => {
      await tx.requirement.deleteMany({ where: { jobId: id } });
      if (requirements.length > 0) {
        await tx.requirement.createMany({ data: requirements });
      }
    }),
  );

  logger.info(
    { jobId: id, requirements: requirements.length },
    "API: job requirements updated",
  );

  return NextResponse.json({
    requirements: await prisma.requirement.findMany({
      where: { jobId: id },
      orderBy: { order: "asc" },
      select: {
        id: true,
        text: true,
        kind: true,
        interpretation: true,
        isCondition: true,
        conditionText: true,
        order: true,
      },
    }),
  });
});