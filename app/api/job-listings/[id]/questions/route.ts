import { auth } from "@/lib/auth";
import { runWithDbContext, updateDbContext, withDbContextScope } from "@/lib/db-context";
import { publicJobWhere } from "@/lib/job-visibility";
import { prisma } from "@/lib/prisma";
import { getActiveTenant } from "@/lib/tenant";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const optionSchema = z.object({
  text: z.string().min(1).max(100),
});

const questionSchema = z.object({
  text: z.string().min(1).max(500),
  type: z.enum(["SINGLE", "MULTIPLE"]),
  options: z.array(optionSchema).min(2).max(10),
});

const putBodySchema = z.object({
  questions: z.array(questionSchema).max(20),
});

export const GET = withDbContextScope(async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  if (req.nextUrl.searchParams.get("manage") === "1") {
    const [session, active] = await Promise.all([auth(), getActiveTenant()]);
    const userId = session?.user?.id;
    if (!active || !userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const job = await prisma.job.findFirst({
      where: {
        id,
        tenantId: active.tenant.id,
        ...(active.membership.role === "ADMIN" ? {} : { createdById: userId }),
      },
      select: { id: true },
    });
    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }
  } else {
    const job = await runWithDbContext({ bypass: true }, () =>
      prisma.job.findFirst({
        where: publicJobWhere({ id }),
        select: { id: true, tenantId: true },
      }),
    );
    if (!job) {
      return NextResponse.json({ questions: [] });
    }
    updateDbContext({ tenantId: job.tenantId });
  }

  const questions = await prisma.screeningQuestion.findMany({
    where: { jobId: id },
    orderBy: { order: "asc" },
    select: {
      id: true,
      text: true,
      type: true,
      order: true,
      options: {
        orderBy: { order: "asc" },
        select: { id: true, text: true, order: true },
      },
    },
  });

  return NextResponse.json({ questions });
});

export const PUT = withDbContextScope(async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const active = await getActiveTenant();
  if (!active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Scoped to the active tenant: a job id from another organisation is a 404
  // here rather than a 403, so job ids cannot be probed across tenants.
  const job = await prisma.job.findFirst({
    where: { id, tenantId: active.tenant.id },
    select: { createdById: true },
  });

  if (!job) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }

  if (active.membership.role !== "ADMIN" && job.createdById !== session.user?.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = putBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  // Prevent destructive re-creation if applicants have already submitted answers:
  // deleting ScreeningQuestion rows cascades to ApplicationAnswer rows, which
  // would destroy historical applicant response data.
  const existingAnswerCount = await prisma.applicationAnswer.count({
    where: { question: { jobId: id } },
  });
  if (existingAnswerCount > 0) {
    return NextResponse.json(
      {
        error:
          "Questions cannot be edited after applicants have submitted answers. Editing would permanently delete their responses.",
      },
      { status: 409 },
    );
  }

  // Replace all questions atomically. The transaction client is pinned by
  // the engine outside the request's async chain; the context is re-entered
  // around it explicitly.
  await runWithDbContext({ tenantId: active.tenant.id }, () =>
    prisma.$transaction(async (tx) => {
      await tx.screeningQuestion.deleteMany({ where: { jobId: id } });

    for (let qi = 0; qi < parsed.data.questions.length; qi++) {
      const q = parsed.data.questions[qi];
      await tx.screeningQuestion.create({
        data: {
          jobId: id,
          text: q.text,
          type: q.type,
          order: qi,
          options: {
            create: q.options.map((opt, oi) => ({
              text: opt.text,
              order: oi,
            })),
          },
        },
      });
    }
    }),
  );

  return NextResponse.json({ ok: true });
});
