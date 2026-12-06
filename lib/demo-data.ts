import type { BoardApplication } from "@/app/recruiter/jobs/[jobId]/Board";
import type {
  MessageKind,
  MessageStart,
} from "@/components/applicants/message-composer";
import { parseFindings, type AssessmentData } from "@/lib/assessment";
import { prepareApplicantMessage } from "@/lib/applicant-message";
import { prisma } from "@/lib/prisma";
import type { StageValue } from "@/lib/stages";

/** A stand-in for the organisation's own Cal.diy or Cal.com link. */
export const DEMO_BOOKING_URL = "https://cal.example.com/nordlys-studio/interview";

/** The drafted message for each application and kind, ready for the browser. */
export type DemoStarts = Record<string, Record<MessageKind, MessageStart>>;

function parseList(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

/**
 * Applications as the Board and the applicant page show them, read from the
 * seeded demo organisation. Narrow it to one listing or one application.
 */
export async function loadDemoApplications(
  tenantId: string,
  where: { jobId?: string; applicationId?: string } = {},
): Promise<BoardApplication[]> {
  const applications = await prisma.application.findMany({
    where: {
      tenantId,
      ...(where.jobId ? { jobId: where.jobId } : {}),
      ...(where.applicationId ? { id: where.applicationId } : {}),
    },
    orderBy: { appliedAt: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      stage: true,
      appliedAt: true,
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

  return applications.map((a) => {
    const byQuestion = new Map<string, { question: string; options: string[] }>();
    for (const answer of a.answers) {
      const entry = byQuestion.get(answer.questionId) ?? {
        question: answer.question.text,
        options: [],
      };
      entry.options.push(answer.option.text);
      byQuestion.set(answer.questionId, entry);
    }
    const assessment: AssessmentData | null = a.evaluation
      ? {
          score: a.evaluation.score,
          reasoning: a.evaluation.reasoning,
          findings: parseFindings(a.evaluation.findings),
          strengths: parseList(a.evaluation.strengths),
          gaps: parseList(a.evaluation.gaps),
          riskFactors: parseList(a.evaluation.riskFactors),
          provider: a.evaluation.provider,
          model: a.evaluation.model,
          evaluatorVersion: a.evaluation.evaluatorVersion,
        }
      : null;
    return {
      id: a.id,
      name: a.name,
      email: a.email,
      phone: a.phone,
      stage: a.stage as StageValue,
      appliedAt: a.appliedAt.toISOString(),
      // Written on request from the stored assessment: see /demo/documents.
      resumePath: `/demo/documents/${a.id}/cv`,
      coverLetterPath: `/demo/documents/${a.id}/cover-letter`,
      score: a.evaluation?.score ?? null,
      assessment,
      reviewRequestedWithoutAi: a.reviewRequestedWithoutAi,
      conditions: a.conditionAnswers.map((c) => ({
        text: c.requirement.text,
        answer: c.answer,
      })),
      answers: Array.from(byQuestion.values()),
      jobTitle: a.job?.title ?? null,
    };
  });
}

/**
 * The messages a recruiter would start from, built here with the same code the
 * signed-in app sends from, so the demo shows exactly what a real one would.
 */
export async function buildDemoStarts(
  tenantId: string,
  applicationIds: string[],
): Promise<DemoStarts> {
  const starts: DemoStarts = {};
  for (const id of applicationIds) {
    const entry = {} as Record<MessageKind, MessageStart>;
    for (const kind of ["REPLY", "INTERVIEW", "REJECTION"] as const) {
      const prepared = await prepareApplicantMessage({
        applicationId: id,
        tenantId,
        kind,
        bookingBase: DEMO_BOOKING_URL,
      });
      entry[kind] = prepared.ok
        ? {
            subject: prepared.subject,
            body: prepared.body,
            canSend: true,
            frame: prepared.frame,
          }
        : {
            subject: "",
            body: "",
            canSend: false,
            note: "This message is not available.",
            frame: null,
          };
    }
    starts[id] = entry;
  }
  return starts;
}
