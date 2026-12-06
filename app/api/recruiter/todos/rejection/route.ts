import { EmailType } from "@/generated/client";
import { deliverEmail, getStatusPageUrl, getUnsubscribeUrl } from "@/lib/email";
import logger from "@/lib/logger";
import { fillTemplate, messageHtml } from "@/lib/message-layout";
import { prisma } from "@/lib/prisma";
import { authoriseRecruiter } from "@/lib/recruiter-access";
import { NextResponse } from "next/server";
import { z } from "zod";

const bodySchema = z.object({
  applicationIds: z.array(z.string().min(1)).min(1).max(100),
  subject: z.string().trim().min(1).max(200),
  /** May hold {name} and {job}, filled in for each applicant. */
  body: z.string().trim().min(1).max(10_000),
});

export type RejectionSkip = {
  id: string;
  reason: "opted-out" | "already-sent" | "not-found" | "failed";
};

/**
 * Sends one rejection message to many applicants. It only sends: it never
 * moves a card, and it leaves out anyone who opted out of email or has
 * already been sent a rejection, so a second click cannot double-mail.
 */
export async function POST(req: Request) {
  const guard = await authoriseRecruiter();
  if ("error" in guard) return guard.error;

  const body = bodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }

  const ids = [...new Set(body.data.applicationIds)];
  const rows = await prisma.application.findMany({
    where: {
      id: { in: ids },
      tenantId: guard.tenantId,
      ...(guard.ownerId ? { job: { is: { createdById: guard.ownerId } } } : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      emailOptOut: true,
      job: { select: { title: true } },
      emailLogs: { where: { type: EmailType.REJECTED }, select: { id: true } },
    },
  });
  const byId = new Map(rows.map((row) => [row.id, row]));

  const sent: string[] = [];
  const skipped: RejectionSkip[] = [];

  for (const id of ids) {
    const row = byId.get(id);
    if (!row) {
      skipped.push({ id, reason: "not-found" });
      continue;
    }
    if (row.emailOptOut) {
      skipped.push({ id, reason: "opted-out" });
      continue;
    }
    if (row.emailLogs.length > 0) {
      skipped.push({ id, reason: "already-sent" });
      continue;
    }

    const vars = { name: row.name, job: row.job?.title ?? "General Position" };
    try {
      const result = await deliverEmail({
        applicationId: id,
        type: EmailType.REJECTED,
        to: row.email,
        subject: fillTemplate(body.data.subject, vars),
        html: messageHtml(
          {
            companyName: guard.tenantName,
            statusUrl: getStatusPageUrl(id),
            unsubscribeUrl: getUnsubscribeUrl(id),
          },
          fillTemplate(body.data.body, vars),
        ),
        text: fillTemplate(body.data.body, vars),
        replyTo: guard.session.user?.email ?? undefined,
        sentBy: guard.session.user?.email ?? undefined,
      });
      if (result.status === "skipped") {
        return NextResponse.json(
          {
            error:
              "Email is not configured on this server, so nothing was sent.",
          },
          { status: 422 },
        );
      }
      sent.push(id);
    } catch (err) {
      logger.error({ id, err }, "Todos: rejection mail failed");
      skipped.push({ id, reason: "failed" });
    }
  }

  logger.info(
    { sent: sent.length, skipped: skipped.length },
    "Todos: rejection mail sent in bulk",
  );
  return NextResponse.json({ sent, skipped });
}
