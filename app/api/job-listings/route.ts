import { withDbContextScope } from "@/lib/db-context";
import { auth } from "@/lib/auth";
import logger from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { sanitizeRichText } from "@/lib/sanitize-html";
import { jobSchema, requirementsSchema } from "@/lib/schemas";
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

async function generateUniqueSlug(
  tenantId: string,
  title: string,
  excludeId?: string,
): Promise<string> {
  const base = generateSlug(title) || "job";
  let slug = base;
  let counter = 2;
  while (true) {
    const existing = await prisma.job.findUnique({
      where: { tenantId_slug: { tenantId, slug } },
      select: { id: true },
    });
    if (!existing || existing.id === excludeId) break;
    slug = `${base}-${counter++}`;
  }
  return slug;
}

const PAGE_SIZE = 10;

export const GET = withDbContextScope(async function GET(req: NextRequest) {
  const active = await getActiveTenant();
  if (!active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = req.nextUrl;
  const q = (searchParams.get("q") ?? "").trim();
  const status = searchParams.get("status") ?? "active";
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1") || 1);
  const limit = Math.min(
    100,
    Math.max(1, parseInt(searchParams.get("limit") ?? String(PAGE_SIZE)) || PAGE_SIZE),
  );

  const where = {
    tenantId: active.tenant.id,
    ...(q
      ? { OR: [{ title: { contains: q } }, { location: { contains: q } }] }
      : {}),
    ...(status === "active"
      ? { isActive: true, archivedAt: null }
      : status === "inactive"
        ? { isActive: false, archivedAt: null }
        : status === "archived"
          ? { archivedAt: { not: null } }
          : { archivedAt: null }),
  };

  const [items, total] = await Promise.all([
    prisma.job.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        location: true,
        salaryRange: true,
        publishedAt: true,
        expiresAt: true,
        startDate: true,
        isActive: true,
        archivedAt: true,
        createdAt: true,
        _count: { select: { applications: true } },
        requirements: {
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
        },
      },
    }),
    prisma.job.count({ where }),
  ]);

  return NextResponse.json({
    items: items.map((item) => ({
      ...item,
      description: sanitizeRichText(item.description),
    })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
});

export const POST = withDbContextScope(async function POST(req: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const currentUser = await getCurrentDbUser(session);
  if (!currentUser) {
    return NextResponse.json({ error: "Session is stale. Please sign in again." }, { status: 401 });
  }

  const active = await getActiveTenant();
  if (!active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    if (active.tenant.isTrial && body?.isActive === true) {
      return NextResponse.json({ error: "Trial listings cannot be published." }, { status: 403 });
    }
    const validation = jobSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Validation failed", details: validation.error.flatten() },
        { status: 400 },
      );
    }

    const slug = await generateUniqueSlug(active.tenant.id, validation.data.title);
    const description = sanitizeRichText(validation.data.description);

    const parsedRequirements = requirementsSchema.safeParse(
      body.requirements ?? [],
    );
    if (!parsedRequirements.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsedRequirements.error.flatten(),
        },
        { status: 400 },
      );
    }
    const requirements = parsedRequirements.data;

    const { publishedAt, expiresAt, ...rest } = validation.data;

    const job = await prisma.job.create({
      data: {
        ...rest,
        isActive: !active.tenant.isTrial && body.isActive !== false,
        description,
        slug,
        publishedAt: !active.tenant.isTrial && publishedAt ? new Date(publishedAt) : undefined,
        expiresAt: expiresAt ? new Date(expiresAt) : undefined,
        tenantId: active.tenant.id,
        createdById: currentUser.id,
        ...(requirements.length > 0
          ? {
              requirements: {
                create: requirements.map((requirement, index) => ({
                  text: requirement.text,
                  kind: requirement.kind,
                  interpretation: requirement.interpretation ?? "",
                  isCondition: requirement.isCondition ?? false,
                  conditionText: requirement.conditionText || requirement.text,
                  order: index,
                })),
              },
            }
          : {}),
      },
      include: { requirements: { orderBy: { order: "asc" } } },
    });
    logger.info(
      { jobId: job.id, slug: job.slug, requirements: requirements.length },
      "API: job created",
    );
    return NextResponse.json(job, { status: 201 });
  } catch (err) {
    logger.error({ err }, "API: POST /api/job-listings error");
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
});

