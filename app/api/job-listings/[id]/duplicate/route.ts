import { withDbContextScope } from "@/lib/db-context";
import { auth } from "@/lib/auth";
import logger from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { sanitizeRichText } from "@/lib/sanitize-html";
import { getActiveTenant } from "@/lib/tenant";
import { generateSlug } from "@/lib/utils";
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

async function generateUniqueSlug(tenantId: string, title: string): Promise<string> {
  const base = generateSlug(title) || "job";
  let slug = base;
  let counter = 2;
  while (true) {
    const existing = await prisma.job.findUnique({
      where: { tenantId_slug: { tenantId, slug } },
      select: { id: true },
    });
    if (!existing) break;
    slug = `${base}-${counter++}`;
  }
  return slug;
}

/**
 * POST: copies a Job — description, requirements and screening questions —
 * into a new unpublished draft in the same tenant. Applications, views and
 * publish/expiry dates do not carry over, so the copy starts clean.
 */
export const POST = withDbContextScope(async function POST(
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

  try {
    const source = await prisma.job.findFirst({
      where: { id, tenantId: active.tenant.id },
      select: {
        id: true,
        title: true,
        description: true,
        location: true,
        salaryRange: true,
        startDate: true,
        createdById: true,
        requirements: {
          orderBy: { order: "asc" },
          select: {
            text: true,
            kind: true,
            interpretation: true,
            isCondition: true,
            conditionText: true,
            order: true,
          },
        },
        screeningQuestions: {
          orderBy: { order: "asc" },
          select: {
            text: true,
            type: true,
            order: true,
            options: {
              orderBy: { order: "asc" },
              select: { text: true, order: true },
            },
          },
        },
      },
    });
    if (!source) return NextResponse.json({ error: "Not found" }, { status: 404 });

    if (active.membership.role !== "ADMIN" && source.createdById !== currentUser.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const title = `${source.title} (copy)`.slice(0, 100);
    const slug = await generateUniqueSlug(active.tenant.id, title);

    const job = await prisma.job.create({
      data: {
        tenantId: active.tenant.id,
        createdById: currentUser.id,
        title,
        slug,
        description: sanitizeRichText(source.description),
        location: source.location,
        salaryRange: source.salaryRange,
        startDate: source.startDate,
        isActive: false,
        requirements: { create: source.requirements },
        screeningQuestions: {
          create: source.screeningQuestions.map((question) => ({
            text: question.text,
            type: question.type,
            order: question.order,
            options: { create: question.options },
          })),
        },
      },
      select: { id: true, title: true, slug: true, isActive: true },
    });

    logger.info({ sourceJobId: id, jobId: job.id }, "API: job duplicated");
    return NextResponse.json(job, { status: 201 });
  } catch (err) {
    logger.error({ err }, "API: POST /api/job-listings/[id]/duplicate error");
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
});
