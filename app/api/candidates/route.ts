import { auth } from "@/lib/auth";
import { runWithDbContext, updateDbContext, withDbContextScope } from "@/lib/db-context";
import { PRIVACY_POLICY_VERSION } from "@/lib/brand";
import { isDemoTenantId } from "@/lib/demo";
import { inngest } from "@/lib/inngest";
import { publicJobWhere } from "@/lib/job-visibility";
import logger from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { createStatusToken } from "@/lib/public-tokens";
import { runEvaluationPipelineDirect } from "@/lib/queue";
import { consumeRateLimit, getRequestIp } from "@/lib/rate-limit";
import {
  applicationAnswersSchema,
  applicationSchema,
  conditionAnswersSchema,
} from "@/lib/schemas";
import { getActiveTenant } from "@/lib/tenant";
import mammoth from "mammoth";
import { randomUUID } from "crypto";
import { mkdir, rm, writeFile } from "fs/promises";
import { NextRequest, NextResponse } from "next/server";
import path from "path";
import { extractText } from "unpdf";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const UPLOADS_DIR = path.join(process.cwd(), "private", "uploads");
const APPLICATION_SUBMISSION_WINDOW_MS = 60 * 60 * 1000;
const APPLICATION_SUBMISSION_IP_LIMIT = 5;
const APPLICATION_SUBMISSION_EMAIL_LIMIT = 3;
const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

type DocKind = "pdf" | "docx";

/**
 * A form-data entry is a File rather than a plain string field. Checked by
 * shape instead of `instanceof File` so it holds across the Node/undici
 * implementations Next.js may use at runtime.
 */
function isUpload(value: FormDataEntryValue | null): value is File {
  return (
    typeof value === "object" &&
    value !== null &&
    "arrayBuffer" in value &&
    typeof value.arrayBuffer === "function"
  );
}

/**
 * Which document format an upload is, based on its name and MIME type.
 * Returns null for anything the application form does not accept.
 */
function docKind(file: File): DocKind | null {
  const name = file.name.toLowerCase();
  if (name.endsWith(".pdf") || file.type === "application/pdf") return "pdf";
  if (name.endsWith(".docx") || file.type === DOCX_MIME) return "docx";
  return null;
}

/**
 * Reads an upload into memory and checks that the bytes match the extension.
 * A file that claims to be a PDF or DOCX but is not one is rejected rather
 * than stored and later handed to a recruiter.
 */
async function readDocument(
  file: File,
  label: string,
): Promise<{ kind: DocKind; bytes: Buffer }> {
  const kind = docKind(file);
  if (!kind) {
    throw new Error(`${label} must be a PDF or DOCX file`);
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.length === 0) {
    throw new Error(`${label} is empty`);
  }
  if (bytes.length > MAX_FILE_SIZE) {
    throw new Error(`${label} must be under 5 MB`);
  }

  if (kind === "pdf" && !bytes.subarray(0, 5).equals(Buffer.from("%PDF-"))) {
    throw new Error(`${label} is not a valid PDF file`);
  }
  if (kind === "docx" && !(bytes[0] === 0x50 && bytes[1] === 0x4b)) {
    throw new Error(`${label} is not a valid DOCX file`);
  }

  return { kind, bytes };
}

async function extractDocumentText(kind: DocKind, bytes: Buffer): Promise<string> {
  try {
    if (kind === "pdf") {
      const { text } = await extractText(new Uint8Array(bytes), {
        mergePages: true,
      });
      return Array.isArray(text) ? text.join("\n") : (text ?? "");
    }
    const { value } = await mammoth.extractRawText({ buffer: bytes });
    return value;
  } catch (err) {
    // The application is still stored and visible to the recruiter. Only the
    // machine-readable text is missing, and the recruiter can open the file.
    logger.warn({ err, kind }, "API: document text extraction failed");
    return "";
  }
}

async function triggerApplicationEvaluation(applicationId: string) {
  const inngestConfigured = Boolean(process.env.INNGEST_EVENT_KEY);

  if (!inngestConfigured) {
    await runEvaluationPipelineDirect(applicationId);
    return;
  }

  try {
    await inngest.send({
      name: "talentio/application.created",
      data: { applicationId },
    });
    logger.info({ applicationId }, "API: application evaluation queued");
  } catch (err) {
    logger.error(
      { applicationId, err },
      "API: Inngest send error; falling back to direct evaluation",
    );
    await runEvaluationPipelineDirect(applicationId);
  }
}

export const POST = withDbContextScope(async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const name = formData.get("name");
    const email = formData.get("email");
    const phone = formData.get("phone");
    const jobId = formData.get("jobId") as string | null;
    const coverLetterEntry = formData.get("coverLetter");
    const coverLetterText = formData.get("coverLetterText");
    const resumeEntry = formData.get("resume");

    const validation = applicationSchema.safeParse({
      name,
      email,
      phone: typeof phone === "string" && phone.trim() ? phone : undefined,
      coverLetterText:
        typeof coverLetterText === "string" && coverLetterText.trim()
          ? coverLetterText
          : undefined,
    });
    if (!validation.success) {
      return NextResponse.json(
        { error: "Validation failed", details: validation.error.flatten() },
        { status: 400 },
      );
    }

    // An application always belongs to a job, and the job decides which tenant
    // it belongs to — the public form has no session to take it from.
    if (!jobId) {
      return NextResponse.json(
        { error: "A job is required to apply." },
        { status: 400 },
      );
    }

    // The public form has no tenant context; this anchor lookup is the one
    // narrow bypassed read, and everything after it runs under the job's tenant.
    const job = await runWithDbContext({ bypass: true }, () =>
      prisma.job.findUnique({
        where: publicJobWhere({ id: jobId }),
        select: { id: true, tenantId: true },
      }),
    );
    if (!job) {
      return NextResponse.json(
        { error: "This job listing is no longer accepting applications." },
        { status: 400 },
      );
    }

    // The demo organisation is open to everyone and its listings are fictional,
    // so an application to one would be a real write to it — and it would start
    // a mail and a scoring run. The public form says so before anyone fills it in.
    if (await isDemoTenantId(job.tenantId)) {
      return NextResponse.json(
        { error: "This is the demo. Applications are turned off here." },
        { status: 403 },
      );
    }

    updateDbContext({ tenantId: job.tenantId });

    const requestIp = getRequestIp(req.headers);
    const ipLimit = consumeRateLimit(
      "application-submission:ip",
      requestIp,
      APPLICATION_SUBMISSION_IP_LIMIT,
      APPLICATION_SUBMISSION_WINDOW_MS,
    );
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: "Too many applications from this IP. Please try again later." },
        {
          status: 429,
          headers: { "Retry-After": String(ipLimit.retryAfterSeconds) },
        },
      );
    }

    const emailLimit = consumeRateLimit(
      "application-submission:email",
      validation.data.email.toLowerCase(),
      APPLICATION_SUBMISSION_EMAIL_LIMIT,
      APPLICATION_SUBMISSION_WINDOW_MS,
    );
    if (!emailLimit.allowed) {
      return NextResponse.json(
        {
          error:
            "Too many applications for this email address. Please try again later.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(emailLimit.retryAfterSeconds) },
        },
      );
    }

    const consentGiven = formData.get("consentGiven") === "true";
    if (!consentGiven) {
      return NextResponse.json(
        { error: "Consent to data processing is required" },
        { status: 400 },
      );
    }

    // Conditions are Requirements the Applicant answers Yes/No. Every Condition
    // on the Job must be answered before the Application is accepted.
    const conditionRaw = formData.get("conditionAnswers");
    let conditionAnswers: { requirementId: string; answer: boolean }[] = [];
    if (typeof conditionRaw === "string" && conditionRaw.trim()) {
      if (conditionRaw.length > 8_192) {
        return NextResponse.json(
          { error: "Condition answers are too large." },
          { status: 400 },
        );
      }
      try {
        const parsed = conditionAnswersSchema.safeParse(
          JSON.parse(conditionRaw),
        );
        if (!parsed.success) {
          return NextResponse.json(
            { error: "Invalid condition answers." },
            { status: 400 },
          );
        }
        conditionAnswers = parsed.data;
      } catch {
        return NextResponse.json(
          { error: "Invalid condition answers." },
          { status: 400 },
        );
      }
    }

    const jobConditions = await prisma.requirement.findMany({
      where: { jobId: job.id, isCondition: true },
      select: { id: true },
    });
    if (jobConditions.length > 0) {
      const answered = new Set(
        conditionAnswers.map((answer) => answer.requirementId),
      );
      const missing = jobConditions.filter((condition) => !answered.has(condition.id));
      if (missing.length > 0) {
        return NextResponse.json(
          { error: "Please answer every condition before applying." },
          { status: 400 },
        );
      }
      // Ignore answers for Requirements that are not Conditions on this Job.
      const validIds = new Set(jobConditions.map((condition) => condition.id));
      const seen = new Set<string>();
      conditionAnswers = conditionAnswers.filter((answer) => {
        if (!validIds.has(answer.requirementId)) return false;
        if (seen.has(answer.requirementId)) return false;
        seen.add(answer.requirementId);
        return true;
      });
    } else {
      conditionAnswers = [];
    }

    if (!isUpload(resumeEntry) || resumeEntry.size === 0) {
      return NextResponse.json(
        { error: "A CV is required" },
        { status: 400 },
      );
    }

    const resume = await readDocument(resumeEntry, "CV").catch((err: Error) => {
      logger.warn({ err }, "API: rejected resume upload");
      return null;
    });
    if (!resume) {
      return NextResponse.json(
        { error: "CV must be a PDF or DOCX file under 5 MB" },
        { status: 400 },
      );
    }

    // The cover letter is optional. It is either an upload or typed text, and
    // the form only sends one of them.
    let coverLetter: { kind: DocKind; bytes: Buffer } | null = null;
    if (isUpload(coverLetterEntry) && coverLetterEntry.size > 0) {
      coverLetter = await readDocument(
        coverLetterEntry,
        "Cover letter",
      ).catch((err: Error) => {
        logger.warn({ err }, "API: rejected cover letter upload");
        return null;
      });
      if (!coverLetter) {
        return NextResponse.json(
          { error: "Cover letter must be a PDF or DOCX file under 5 MB" },
          { status: 400 },
        );
      }
    }

    await mkdir(UPLOADS_DIR, { recursive: true });

    // Save the CV to the private directory (not publicly served).
    const resumeName = `${randomUUID()}.${resume.kind}`;
    let coverLetterName: string | null = null;

    let application;
    try {
      await writeFile(path.join(UPLOADS_DIR, resumeName), resume.bytes);
      const resumeText = await extractDocumentText(resume.kind, resume.bytes);

      let coverLetterPath: string | null = null;
      let coverLetterBody = validation.data.coverLetterText ?? "";
      if (coverLetter) {
        coverLetterName = `${randomUUID()}.${coverLetter.kind}`;
        await writeFile(path.join(UPLOADS_DIR, coverLetterName), coverLetter.bytes);
        coverLetterPath = `/api/uploads/${coverLetterName}`;
        const extracted = await extractDocumentText(
          coverLetter.kind,
          coverLetter.bytes,
        );
        if (extracted) coverLetterBody = extracted;
      }

      application = await prisma.application.create({
        data: {
          tenantId: job.tenantId,
          name: validation.data.name,
          email: validation.data.email,
          phone: validation.data.phone || null,
          resumePath: `/api/uploads/${resumeName}`,
          resumeText,
          coverLetterPath,
          coverLetterText: coverLetterBody,
          consentGiven: true,
          consentAt: new Date(),
          privacyPolicyVersion: PRIVACY_POLICY_VERSION,
          jobId: job.id,
        },
      });
    } catch (error) {
      // Nothing referenced the files yet: without this cleanup every failed
      // submission leaves them on disk, and the submitter is anonymous so
      // nothing else would ever remove them.
      await rm(path.join(UPLOADS_DIR, resumeName), { force: true });
      if (coverLetterName) {
        await rm(path.join(UPLOADS_DIR, coverLetterName), { force: true });
      }
      throw error;
    }

    // Persist the Yes/No answers to Conditions.
    if (conditionAnswers.length > 0) {
      await prisma.applicationCondition.createMany({
        data: conditionAnswers.map((answer) => ({
          applicationId: application.id,
          requirementId: answer.requirementId,
          answer: answer.answer,
        })),
      });
    }

    // Persist screening question answers — all IDs are validated against the DB
    // to prevent IDOR: an applicant submitting questionId/optionId values from a
    // different job is silently rejected.
    const answersRaw = formData.get("answers") as string | null;
    if (answersRaw && jobId) {
      if (answersRaw.length > 8_192) {
        logger.warn(
          { applicationId: application.id },
          "API: answers payload too large, skipping",
        );
      } else {
        try {
          const rawParsed = JSON.parse(answersRaw);
          const parsed = applicationAnswersSchema.safeParse(rawParsed);
          if (!parsed.success) {
            logger.warn(
              { applicationId: application.id },
              "API: invalid answers payload shape, skipping",
            );
          } else {
            const submittedQuestionIds = parsed.data.map((a) => a.questionId);

            // Load only questions belonging to THIS job that match submitted IDs
            const validQuestions = await prisma.screeningQuestion.findMany({
              where: { jobId, id: { in: submittedQuestionIds } },
              select: {
                id: true,
                type: true,
                options: { select: { id: true } },
              },
            });

            // Build a lookup: questionId → { type, validOptionIds }
            const validQuestionsById = new Map(
              validQuestions.map((q) => [
                q.id,
                {
                  type: q.type,
                  validOptionIds: new Set(q.options.map((o) => o.id)),
                },
              ]),
            );

            const rows: {
              applicationId: string;
              questionId: string;
              optionId: string;
            }[] = [];

            for (const { questionId, optionIds } of parsed.data) {
              const validQuestion = validQuestionsById.get(questionId);
              if (!validQuestion) continue; // question not in this job — discard

              const validOptionIds = [...new Set(optionIds)].filter((optionId) =>
                validQuestion.validOptionIds.has(optionId),
              );

              if (validQuestion.type === "SINGLE") {
                if (validOptionIds.length !== 1) continue; // SINGLE requires exactly one valid option
              } else if (validQuestion.type === "MULTIPLE") {
                if (validOptionIds.length < 1) continue; // MULTIPLE requires at least one valid option
              }

              for (const optionId of validOptionIds) {
                rows.push({ applicationId: application.id, questionId, optionId });
              }
            }

            if (rows.length > 0) {
              await prisma.applicationAnswer.createMany({ data: rows });
            }
          }
        } catch {
          logger.warn(
            { applicationId: application.id },
            "API: failed to process screening answers",
          );
        }
      }
    }

    logger.info({ applicationId: application.id }, "API: application created");

    void triggerApplicationEvaluation(application.id).catch((err) =>
      logger.error(
        { applicationId: application.id, err },
        "API: pipeline error",
      ),
    );

    return NextResponse.json(
      {
        id: application.id,
        name: application.name,
        email: application.email,
        stage: application.stage,
        statusPath: `/status/${createStatusToken(application.id)}`,
      },
      { status: 201 },
    );
  } catch (err) {
    logger.error({ err }, "API: POST /api/candidates error");
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
});

export const GET = withDbContextScope(async function GET() {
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

  const applications = await prisma.application.findMany({
    where: {
      tenantId: active.tenant.id,
      ...(!isAdmin && currentUserId
        ? { job: { is: { createdById: currentUserId } } }
        : {}),
    },
    orderBy: { appliedAt: "desc" },
    take: 500,
    select: {
      id: true,
      name: true,
      email: true,
      stage: true,
      appliedAt: true,
      evaluation: { select: { score: true } },
    },
  });
  return NextResponse.json(applications);
});