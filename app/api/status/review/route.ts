import { runWithDbContext, updateDbContext, withDbContextScope } from "@/lib/db-context";
import logger from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { createStatusToken, verifyStatusToken } from "@/lib/public-tokens";
import { consumeRateLimit, getRequestIp } from "@/lib/rate-limit";
import { NextRequest, NextResponse } from "next/server";

/**
 * The Applicant asks for a review by a person instead of an AI assessment.
 *
 * Scoring is always on, so the right to a human review cannot be a switch that
 * turns the product off. It is an individual request: the score is hidden from
 * Recruiters and any stored evaluation is deleted. The request is authorised by
 * the Applicant's own status token, not by a session.
 */
export const POST = withDbContextScope(async function POST(req: NextRequest) {
  const ip = getRequestIp(req.headers);
  const limit = consumeRateLimit(
    "review-without-ai",
    ip,
    5,
    60 * 60 * 1000,
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }

  const body = await req.json().catch(() => null);
  const token = typeof body?.token === "string" ? body.token : null;
  if (!token) {
    return NextResponse.json({ error: "A status token is required." }, { status: 400 });
  }

  const applicationId = verifyStatusToken(token);
  if (!applicationId) {
    return NextResponse.json({ error: "Invalid status token." }, { status: 400 });
  }

  // Token-authorised, no session: the anchor lookup is bypassed narrowly and
  // the writes below run under the application's own tenant.
  const application = await runWithDbContext({ bypass: true }, () =>
    prisma.application.findUnique({
      where: { id: applicationId },
      select: { id: true, tenantId: true, reviewRequestedWithoutAi: true },
    }),
  );
  if (!application) {
    return NextResponse.json({ error: "Application not found." }, { status: 404 });
  }

  if (application.reviewRequestedWithoutAi) {
    return NextResponse.json({
      ok: true,
      alreadyRequested: true,
      statusPath: `/status/${createStatusToken(application.id)}`,
    });
  }

  updateDbContext({ tenantId: application.tenantId });

  await prisma.$transaction([
    prisma.application.update({
      where: { id: application.id },
      data: {
        reviewRequestedWithoutAi: true,
        reviewRequestedAt: new Date(),
      },
    }),
    // The Applicant asked us not to use an AI score. Keeping a hidden one would
    // still be processing it for recruitment, so it is removed.
    prisma.evaluation.deleteMany({ where: { applicationId: application.id } }),
  ]);

  logger.info(
    { applicationId: application.id },
    "API: applicant requested review without AI",
  );

  return NextResponse.json({
    ok: true,
    statusPath: `/status/${createStatusToken(application.id)}`,
  });
});