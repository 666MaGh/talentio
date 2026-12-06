import type { BoardApplication } from "@/app/recruiter/jobs/[jobId]/Board";
import { parseFindings, type AssessmentData } from "@/lib/assessment";
import { prisma } from "@/lib/prisma";
import type { StageValue } from "@/lib/stages";

function parseList(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

/**
 * Applications as the Board and the applicant page show them.
 *
 * `ownerId` limits the result to listings that recruiter created; an admin
 * passes none and sees the whole organisation. Narrow it to one listing or one
 * application with `jobId` or `applicationId`.
 */
export async function loadApplications(input: {
  tenantId: string;
  ownerId?: string;
  jobId?: string;
  applicationId?: string;
}): Promise<(BoardApplication & { jobId: string | null })[]> {
  const applications = await prisma.application.findMany({
    where: {
      tenantId: input.tenantId,
      ...(input.jobId ? { jobId: input.jobId } : {}),
      ...(input.applicationId ? { id: input.applicationId } : {}),
      ...(input.ownerId ? { job: { is: { createdById: input.ownerId } } } : {}),
    },
    orderBy: { appliedAt: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      stage: true,
      appliedAt: true,
      resumePath: true,
      coverLetterPath: true,
      jobId: true,
      job: { select: { title: true } },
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
      reviewRequestedWithoutAi: true,
      conditionAnswers: {
        orderBy: { requirement: { order: "asc" } },
        select: { answer: true, requirement: { select: { text: true } } },
      },
      answers: {
        orderBy: { question: { order: "asc" } },
        select: {
          questionId: true,
          question: { select: { text: true } },
          option: { select: { text: true } },
        },
      },
    },
  });

  return applications.map((application) => {
    const byQuestion = new Map<string, { question: string; options: string[] }>();
    for (const answer of application.answers) {
      const entry = byQuestion.get(answer.questionId) ?? {
        question: answer.question.text,
        options: [],
      };
      entry.options.push(answer.option.text);
      byQuestion.set(answer.questionId, entry);
    }
    const evaluation = application.evaluation;
    const assessment: AssessmentData | null = evaluation
      ? {
          score: evaluation.score,
          reasoning: evaluation.reasoning,
          findings: parseFindings(evaluation.findings),
          strengths: parseList(evaluation.strengths),
          gaps: parseList(evaluation.gaps),
          riskFactors: parseList(evaluation.riskFactors),
          provider: evaluation.provider,
          model: evaluation.model,
          evaluatorVersion: evaluation.evaluatorVersion,
        }
      : null;
    return {
      id: application.id,
      name: application.name,
      email: application.email,
      phone: application.phone,
      stage: application.stage as StageValue,
      appliedAt: application.appliedAt.toISOString(),
      resumePath: application.resumePath,
      coverLetterPath: application.coverLetterPath,
      score: evaluation?.score ?? null,
      assessment,
      reviewRequestedWithoutAi: application.reviewRequestedWithoutAi,
      conditions: application.conditionAnswers.map((c) => ({
        text: c.requirement.text,
        answer: c.answer,
      })),
      answers: Array.from(byQuestion.values()),
      jobTitle: application.job?.title ?? null,
      jobId: application.jobId,
    };
  });
}
