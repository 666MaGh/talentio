import { EmailType } from "@/generated/client";
import { evaluateApplication, findingsToList, SubscriptionRequiredError } from "@/lib/ai";
import { runWithDbContext } from "@/lib/db-context";
import { DemoReadOnlyError } from "@/lib/demo-account";
import { LlmBlockedError } from "@/lib/llm-billing";
import { sendApplicationEmail } from "@/lib/email";
import { inngest } from "@/lib/inngest";
import logger from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import fs from "fs/promises";
import path from "path";

/**
 * Inngest function: durable AI evaluation pipeline.
 *
 * The pipeline scores an Application and stores the Evaluation. It never moves
 * the Application between Stages — only a Recruiter does that, on the Board.
 */
export const analyzeApplication = inngest.createFunction(
  {
    id: "analyze-application",
    retries: 5,
  },
  { event: "talentio/application.created" },
  async ({ event, step }) => {
    const { applicationId } = event.data as { applicationId: string };

    // Log inside a durable step so it runs once even when Inngest replays the function body.
    await step.run("log-pipeline-start", async () => {
      logger.info({ applicationId }, "Pipeline: analyzeApplication started");
    });

    // Send application confirmation email (best-effort — does not block evaluation)
    await step.run("send-applied-email", async () => {
      // Runs before the application is fetched, so no tenant context exists
      // yet; the mail is keyed to the one application the signed event names.
      await runWithDbContext({ bypass: true }, async () => {
        try {
          await sendApplicationEmail({ applicationId, type: EmailType.APPLIED });
        } catch (error) {
          logger.warn({ applicationId, step: "send-applied-email", error }, "Pipeline: applied email failed — continuing evaluation");
        }
      });
    });

    // Fetch application + job + readable requirements (conditions are answered
    // by the Applicant, so they are not part of the AI score).
    const application = await step.run("fetch-application", async () => {
      try {
        // The anchor lookup: no tenant is known until the row says which one.
        return await runWithDbContext({ bypass: true }, () =>
          prisma.application.findUniqueOrThrow({
            where: { id: applicationId },
            include: {
              job: {
                include: {
                  requirements: {
                    where: { isCondition: false },
                    orderBy: { order: "asc" },
                  },
                },
              },
            },
          }),
        );
      } catch (error) {
        logger.error({ applicationId, step: "fetch-application", error }, "Pipeline: step failed");
        throw error;
      }
    });

    // An Applicant who asked for a review without AI must not be scored.
    if (application.reviewRequestedWithoutAi) {
      await step.run("log-review-without-ai", async () => {
        logger.info(
          { applicationId },
          "Pipeline: applicant asked for review without AI — skipping score",
        );
      });
      return { skipped: "review-without-ai" };
    }

    const requirements = (application.job?.requirements ?? []).map((requirement) => ({
      id: requirement.id,
      text: requirement.text,
      kind: requirement.kind,
      interpretation: requirement.interpretation,
    }));

    if (requirements.length === 0) {
      await step.run("log-no-requirements", async () => {
        logger.warn(
          { applicationId },
          "Pipeline: Job has no Requirements — leaving the Application unscored",
        );
      });
      return { skipped: "no-requirements" };
    }

    // Run AI evaluation
    const evaluated = await step.run("ai-evaluate", async () => {
      try {
        const job = application.job;
        const { result, promptSnapshot, provenance } = await runWithDbContext(
          { tenantId: application.tenantId },
          () =>
            evaluateApplication({
              jobTitle: job?.title ?? "General Position",
              jobDescription: job?.description ?? "",
              requirements,
              resumeText: application.resumeText,
              coverLetterText: application.coverLetterText,
              candidateName: application.name,
              tenantId: application.tenantId,
              applicationId,
            }),
        );
        return { result, promptSnapshot, provenance };
      } catch (error) {
        // Out of AI budget, or the demo organisation: neither is a failure
        // worth retrying. Leave the Application unscored so a recruiter can see
        // it on the Board and act on it.
        if (error instanceof LlmBlockedError) {
          logger.warn({ applicationId, tenantId: application.tenantId }, "Pipeline: AI cap reached — application left unscored");
          return null;
        }
        if (error instanceof DemoReadOnlyError || error instanceof SubscriptionRequiredError) {
          logger.info({ applicationId }, error.message);
          return null;
        }
        logger.error({ applicationId, step: "ai-evaluate", error }, "Pipeline: step failed");
        throw error;
      }
    });

    if (!evaluated) return { skipped: "ai-cap-reached" };

    // Save the evaluation. The Application keeps its Stage: a score informs a
    // Recruiter's decision, it never moves or rejects an Application.
    await step.run("save-evaluation", async () => {
      await runWithDbContext({ tenantId: application.tenantId }, async () => {
      try {
        // Re-check: the Applicant may have asked for a no-AI review while the
        // model was running. If so, do not keep a score they asked us not to use.
        const current = await prisma.application.findUnique({
          where: { id: applicationId },
          select: { reviewRequestedWithoutAi: true },
        });
        if (current?.reviewRequestedWithoutAi) {
          await prisma.evaluation.deleteMany({ where: { applicationId } });
          logger.info(
            { applicationId },
            "Pipeline: applicant asked for review without AI — evaluation discarded",
          );
          return;
        }

        const { result, promptSnapshot, provenance } = evaluated;
        const lists = findingsToList(result.findings);
        const data = {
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
          // AI never makes an automated decision, so this is always false.
          autoDecision: false,
        };

        await prisma.evaluation.upsert({
          where: { applicationId },
          update: data,
          create: { applicationId, ...data },
        });
      } catch (error) {
        logger.error({ applicationId, step: "save-evaluation", error }, "Pipeline: step failed");
        throw error;
      }
      });
    });

    await step.run("log-pipeline-complete", async () => {
      logger.info(
        {
          applicationId,
          score: evaluated.result.score,
          provider: evaluated.provenance.provider,
          model: evaluated.provenance.model,
          promptHash: evaluated.provenance.promptHash,
          evaluatorVersion: evaluated.provenance.evaluatorVersion,
        },
        "Pipeline: analyzeApplication completed",
      );
    });
  },
);

/** Inngest cron function: delete application records (+ uploaded documents) past the retention window */
export const purgeExpiredApplications = inngest.createFunction(
  { id: "purge-expired-applications", retries: 2 }, // Max 2 attempts for daily purge
  { cron: "0 2 * * *" }, // runs daily at 02:00 UTC
  async ({ step }) => {
    // Retention is configured per tenant, so the purge walks tenants one at a
    // time and never mixes their applications in a single query.
    const tenants = await step.run("fetch-tenants", async () =>
      prisma.tenant.findMany({ select: { id: true, name: true } }),
    );

    let deletedTotal = 0;
    let warnedTotal = 0;

    for (const tenant of tenants) {
      const prefix = `purge-${tenant.id}`;

      const setting = await step.run(`${prefix}-read-retention`, async () => {
        return runWithDbContext({ tenantId: tenant.id }, () =>
          prisma.setting.findUnique({
            where: { tenantId_key: { tenantId: tenant.id, key: "RETENTION_DAYS" } },
          }),
        );
      });

      const retentionDays = setting ? parseInt(setting.value, 10) : 90;
      if (isNaN(retentionDays) || retentionDays <= 0) {
        logger.warn(
          { tenantId: tenant.id, retentionDays: setting?.value },
          "Purge: invalid RETENTION_DAYS, skipping tenant",
        );
        continue;
      }

      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - retentionDays);

      const expired = await step.run(`${prefix}-fetch-expired`, async () => {
        return runWithDbContext({ tenantId: tenant.id }, () =>
          prisma.application.findMany({
            where: { tenantId: tenant.id, appliedAt: { lt: cutoff } },
            select: { id: true, resumePath: true, coverLetterPath: true },
          }),
        );
      });

      // Send GDPR data retention warning to applicants expiring in <= 7 days
      const warned = await step.run(`${prefix}-send-warnings`, async () => {
        return runWithDbContext({ tenantId: tenant.id }, async () => {
          if (retentionDays < 7) return 0;

        const warnCutoff = new Date();
        warnCutoff.setDate(warnCutoff.getDate() - (retentionDays - 7));

        const aboutToExpire = await prisma.application.findMany({
          where: { tenantId: tenant.id, appliedAt: { gte: cutoff, lt: warnCutoff } },
          select: {
            id: true,
            emailLogs: { where: { type: EmailType.DATA_RETENTION_WARNING }, select: { id: true } },
          },
        });

        let count = 0;
        for (const a of aboutToExpire) {
          if (a.emailLogs.length > 0) continue; // warning already sent
          try {
            await sendApplicationEmail({ applicationId: a.id, type: EmailType.DATA_RETENTION_WARNING });
            count++;
          } catch (error) {
            logger.warn(
              { applicationId: a.id, tenantId: tenant.id, error },
              "Purge: retention warning email failed — skipping application",
            );
          }
        }

        logger.info({ tenantId: tenant.id, warned: count, total: aboutToExpire.length }, "Purge: sent retention warnings");
          return count;
        });
      });

      // Delete uploaded CVs and cover letters from disk
      await step.run(`${prefix}-delete-files`, async () => {
        const uploadsDir = path.join(process.cwd(), "private", "uploads");
        for (const application of expired) {
          for (const filePath of [application.resumePath, application.coverLetterPath]) {
            if (!filePath) continue;
            const filename = path.basename(filePath);
            // Only delete UUIDs (guard against unexpected paths)
            if (/^[a-f0-9-]{36}\.(pdf|docx)$/i.test(filename)) {
              await fs.unlink(path.join(uploadsDir, filename)).catch(() => {
                // File already gone — not an error
              });
            }
          }
        }
      });

      // Delete application records (Evaluation cascades automatically)
      const { count } = await step.run(`${prefix}-delete-records`, async () => {
        return runWithDbContext({ tenantId: tenant.id }, () =>
          prisma.application.deleteMany({
            where: { tenantId: tenant.id, id: { in: expired.map((a) => a.id) } },
          }),
        );
      });

      deletedTotal += count;
      warnedTotal += warned;
      logger.info({ tenantId: tenant.id, deleted: count, retentionDays, cutoff }, "Purge: tenant completed");
    }

    logger.info({ deleted: deletedTotal, warned: warnedTotal, tenants: tenants.length }, "Purge: completed");
    return { deleted: deletedTotal, warned: warnedTotal };
  },
);

/**
 * Fallback fire-and-forget pipeline for when Inngest is not configured.
 * Used in development without the Inngest Dev Server.
 */
export async function runEvaluationPipelineDirect(applicationId: string): Promise<void> {
  logger.info({ applicationId }, "Pipeline: starting direct evaluation");

  // Send APPLIED confirmation email (best effort)
  sendApplicationEmail({ applicationId, type: EmailType.APPLIED }).catch((err) =>
    logger.warn({ applicationId, err }, "Pipeline: applied email failed"),
  );

  try {
    const application = await prisma.application.findUniqueOrThrow({
      where: { id: applicationId },
      include: {
        job: {
          include: {
            requirements: {
              where: { isCondition: false },
              orderBy: { order: "asc" },
            },
          },
        },
      },
    });

    if (application.reviewRequestedWithoutAi) {
      logger.info(
        { applicationId },
        "Pipeline: applicant asked for review without AI — skipping score",
      );
      return;
    }

    const requirements = (application.job?.requirements ?? []).map((requirement) => ({
      id: requirement.id,
      text: requirement.text,
      kind: requirement.kind,
      interpretation: requirement.interpretation,
    }));

    if (requirements.length === 0) {
      logger.warn(
        { applicationId },
        "Pipeline: Job has no Requirements — leaving the Application unscored",
      );
      return;
    }

    const { result, promptSnapshot, provenance } = await evaluateApplication({
      jobTitle: application.job?.title ?? "General Position",
      jobDescription: application.job?.description ?? "",
      requirements,
      resumeText: application.resumeText,
      coverLetterText: application.coverLetterText,
      candidateName: application.name,
      tenantId: application.tenantId,
      applicationId,
    });

    // Re-check the no-AI flag: the Applicant may have asked while we ran.
    const current = await prisma.application.findUnique({
      where: { id: applicationId },
      select: { reviewRequestedWithoutAi: true },
    });
    if (current?.reviewRequestedWithoutAi) {
      await prisma.evaluation.deleteMany({ where: { applicationId } });
      logger.info(
        { applicationId },
        "Pipeline: applicant asked for review without AI — evaluation discarded",
      );
      return;
    }

    const lists = findingsToList(result.findings);
    const data = {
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
    };
    await prisma.evaluation.upsert({
      where: { applicationId },
      update: data,
      create: { applicationId, ...data },
    });

    logger.info(
      { applicationId, score: result.score },
      "Pipeline: direct evaluation complete",
    );
  } catch (error) {
    if (error instanceof DemoReadOnlyError || error instanceof SubscriptionRequiredError) {
      logger.info({ applicationId }, error.message);
      return;
    }
    if (error instanceof LlmBlockedError) {
      logger.warn({ applicationId, tenantId: error.tenantId }, "Pipeline: AI cap reached — application left unscored");
      return;
    }
    logger.error({ applicationId, error }, "Pipeline: direct evaluation failed");
    throw error;
  }
}