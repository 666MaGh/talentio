import { withDbContextScope } from "@/lib/db-context";
import { auth } from "@/lib/auth";
import logger from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { sanitizeRichText } from "@/lib/sanitize-html";
import { jobSchema } from "@/lib/schemas";
import { archiveBlockMessage } from "@/lib/stages";
import { getActiveTenant } from "@/lib/tenant";
import type { Session } from "next-auth";
import { NextRequest, NextResponse } from "next/server";

async function getCurrentDbUser(session: Session | null) {
  const email = session?.user?.email;
  if (!email) return null;

  return prisma.user.findUnique({
    where: { email },
    select: { id: true, role: true, email: true },
  });
}

export const PATCH = withDbContextScope(async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const currentUser = await getCurrentDbUser(session);
  if (!currentUser) {
    return NextResponse.json({ error: "Session is stale. Please sign in again." }, { status: 401 });
  }

  const { id } = await params;

  const active = await getActiveTenant();
  if (!active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // The job must exist in the active tenant, and recruiters may only touch
  // their own. Admins can edit any job inside their tenant.
  const existing = await prisma.job.findFirst({
    where: { id, tenantId: active.tenant.id },
    select: { id: true, createdById: true },
  });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (active.membership.role !== "ADMIN" && existing.createdById !== currentUser.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await req.json();
    if (active.tenant.isTrial && body?.isActive === true) {
      return NextResponse.json({ error: "Trial listings cannot be published." }, { status: 403 });
    }

    // Toggle-only call: { isActive } and/or { archived }
    const toggles = (body ?? {}) as Record<string, unknown>;
    const keys = Object.keys(toggles);
    if (
      keys.length > 0 &&
      keys.every((key) => key === "isActive" || key === "archived")
    ) {
      const data: { isActive?: boolean; archivedAt?: Date | null } = {};
      if ("isActive" in toggles) {
        if (typeof toggles.isActive !== "boolean") {
          return NextResponse.json({ error: "isActive must be a boolean" }, { status: 400 });
        }
        data.isActive = toggles.isActive;
      }
      if ("archived" in toggles) {
        if (typeof toggles.archived !== "boolean") {
          return NextResponse.json({ error: "archived must be a boolean" }, { status: 400 });
        }
        if (toggles.archived) {
          // An archived Job's Applications can no longer be worked, so every
          // one must already be settled as Hired or Rejected.
          const openCount = await prisma.application.count({
            where: {
              jobId: id,
              tenantId: active.tenant.id,
              stage: { notIn: ["HIRED", "REJECTED"] },
            },
          });
          const blocked = archiveBlockMessage(openCount);
          if (blocked) {
            return NextResponse.json(
              { error: blocked, openApplications: openCount },
              { status: 409 },
            );
          }
        }
        data.archivedAt = toggles.archived ? new Date() : null;
        // An archived Job is never open to applicants.
        if (toggles.archived) data.isActive = false;
      }
      const job = await prisma.job.update({ where: { id }, data });
      logger.info(
        { jobId: id, isActive: job.isActive, archived: job.archivedAt !== null },
        "API: job toggled",
      );
      return NextResponse.json(job);
    }

    // Full update — validate all editable fields
    const validation = jobSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Validation failed", details: validation.error.flatten() },
        { status: 400 },
      );
    }
    const { publishedAt, expiresAt, ...rest } = validation.data;
    const description = sanitizeRichText(rest.description);
    const job = await prisma.job.update({
      where: { id },
      data: {
        ...rest,
        description,
        ...(!active.tenant.isTrial && publishedAt !== undefined ? { publishedAt: publishedAt.trim() ? new Date(publishedAt) : null } : {}),
        ...(expiresAt !== undefined ? { expiresAt: expiresAt.trim() ? new Date(expiresAt) : null } : {}),
      },
    });
    logger.info({ jobId: id }, "API: job updated");
    return NextResponse.json(job);
  } catch (err) {
    logger.error({ err }, "API: PATCH /api/job-listings/[id] error");
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
});

export const DELETE = withDbContextScope(async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const currentUser = await getCurrentDbUser(session);
  if (!currentUser) {
    return NextResponse.json({ error: "Session is stale. Please sign in again." }, { status: 401 });
  }

  const { id } = await params;

  const active = await getActiveTenant();
  if (!active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const existing = await prisma.job.findFirst({
    where: { id, tenantId: active.tenant.id },
    select: { id: true, createdById: true },
  });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (active.membership.role !== "ADMIN" && existing.createdById !== currentUser.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    await prisma.job.delete({ where: { id } });
    logger.info({ jobId: id }, "API: job deleted");
    return NextResponse.json({ success: true });
  } catch (err) {
    logger.error({ err }, "API: DELETE /api/job-listings/[id] error");
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
});

