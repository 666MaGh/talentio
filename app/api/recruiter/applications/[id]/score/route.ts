import { withDbContextScope } from "@/lib/db-context";
import { evaluateApplication, findingsToList, SubscriptionRequiredError } from "@/lib/ai";
import { auth } from "@/lib/auth";
import logger from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { getActiveTenant } from "@/lib/tenant";
import { NextRequest, NextResponse } from "next/server";

/**
 * Scores one Application now.
 *
 * Scoring runs when an Application arrives, but an Application can be left
 * "Not scored" when the CV text could not be read or the provider failed. This
 * is the explicit retry: a Recruiter can score it later without resubmitting.
 */
export const POST = withDbContextScope(async function POST(
  _req: NextRequest,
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
  if (active.tenant.isTrial) {
    return NextResponse.json({ error: "AI features are unavailable in trial workspaces." }, { status: 403 });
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

  const application = await prisma.application.findFirst({
    where: { id, tenantId: active.tenant.id },
    select: {
      id: true,
      name: true,
      tenantId: true,
      resumeText: true,
      coverLetterText: true,
      reviewRequestedWithoutAi: true,
      job: {
        select: {
          title: true,
          description: true,
          createdById: true,
          requirements: {
            where: { isCondition: false },
            orderBy: { order: "asc" },
            select: {
              id: true,
              text: true,
              kind: true,
              interpretation: true,
            },
          },
        },
      },
    },
  });

  if (!application) {
    return NextResponse.json({ error: "Application not found" }, { status: 404 });
  }

  if (!isAdmin && application.job?.createdById !== currentUserId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (application.reviewRequestedWithoutAi) {
    return NextResponse.json(
      {
        error:
          "This Applicant asked for a review without AI. The score is hidden for this Application.",
      },
      { status: 409 },
    );
  }

  const requirements = application.job?.requirements ?? [];
  if (requirements.length === 0) {
    return NextResponse.json(
      { error: "Add at least one requirement to this Job before scoring." },
      { status: 422 },
    );
  }

  const resumeText = application.resumeText?.trim() ?? "";
  const coverLetterText = application.coverLetterText?.trim() ?? "";
  if (!resumeText && !coverLetterText) {
    return NextResponse.json(
      {
        error:
          "There is no text to score: the CV could not be read and there is no cover letter. Open the CV to check it.",
      },
      { status: 422 },
    );
  }

  try {
    const { result, promptSnapshot, provenance } = await evaluateApplication({
      jobTitle: application.job?.title ?? "General Position",
      jobDescription: application.job?.description ?? "",
      requirements,
      resumeText,
      coverLetterText,
      candidateName: application.name,
      tenantId: application.tenantId,
      applicationId: application.id,
    });

    const lists = findingsToList(result.findings);
    // Re-check: the Applicant may have asked for a no-AI review while the
    // model was running. If so, do not keep a score they asked us not to use.
    const current = await prisma.application.findUnique({
      where: { id: application.id },
      select: { reviewRequestedWithoutAi: true },
    });
    if (current?.reviewRequestedWithoutAi) {
      return NextResponse.json(
        {
          error:
            "This Applicant asked for a review without AI. The score is hidden for this Application.",
        },
        { status: 409 },
      );
    }

    const evaluation = await prisma.evaluation.upsert({
      where: { applicationId: application.id },
      update: {
        score: result.score,
        reasoning: result.reasoning,
        pros: JSON.stringify(lists.strengths),
        cons: JSON.stringify(lists.gaps),
        findings: JSON.stringify(result.findings),
        strengths: JSON.stringify(lists.strengths),
        gaps: JSON.stringify(lists.gaps),
        riskFactors: JSON.stringify(lists.riskFactors),
        promptSnapshot,
        provider: provenance.provider,
        model: provenance.model,
        promptHash: provenance.promptHash,
        evaluatorVersion: provenance.evaluatorVersion,
        redactions: JSON.stringify(provenance.redactions),
        autoDecision: false,
        createdAt: new Date(),
      },
      create: {
        applicationId: application.id,
        tenantId: application.tenantId,
        score: result.score,
        reasoning: result.reasoning,
        pros: JSON.stringify(lists.strengths),
        cons: JSON.stringify(lists.gaps),
        findings: JSON.stringify(result.findings),
        strengths: JSON.stringify(lists.strengths),
        gaps: JSON.stringify(lists.gaps),
        riskFactors: JSON.stringify(lists.riskFactors),
        promptSnapshot,
        provider: provenance.provider,
        model: provenance.model,
        promptHash: provenance.promptHash,
        evaluatorVersion: provenance.evaluatorVersion,
        redactions: JSON.stringify(provenance.redactions),
        autoDecision: false,
      },
      select: {
        id: true,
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
    });

    logger.info(
      {
        applicationId: application.id,
        score: evaluation.score,
        evaluatorVersion: evaluation.evaluatorVersion,
      },
      "API: application scored on request",
    );

    return NextResponse.json(evaluation);
  } catch (error) {
    if (error instanceof SubscriptionRequiredError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    logger.error(
      { applicationId: application.id, error },
      "API: on-demand scoring failed",
    );
    return NextResponse.json(
      { error: "Scoring failed. Please try again." },
      { status: 502 },
    );
  }
});