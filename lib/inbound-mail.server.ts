import { sendReplyNotice } from "@/lib/email";
import type { InboundDeps } from "@/lib/inbound-email";
import { runWithDbContext } from "@/lib/db-context";
import logger from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { Resend } from "resend";

const APP_URL = process.env.APP_URL ?? "http://localhost:3000";

/** Who gets a mail copy of a reply: the listing's owner, or the admins when it has none. */
async function noticeRecipients(applicationId: string): Promise<string[]> {
  const application = await prisma.application.findUnique({
    where: { id: applicationId },
    select: {
      tenantId: true,
      job: { select: { createdById: true } },
    },
  });
  if (!application) return [];

  const ownerId = application.job?.createdById ?? null;
  const members = await prisma.membership.findMany({
    where: {
      tenantId: application.tenantId,
      notifyOnReply: true,
      ...(ownerId ? { userId: ownerId } : { role: "ADMIN" }),
    },
    select: { user: { select: { email: true } } },
  });
  return members.map((member) => member.user.email);
}

/** The real dependencies: the database, the provider's receiving API and a mail copy. */
export function inboundDeps(resend: Resend): InboundDeps {
  return {
    // The webhook has no session and no tenant until the signed reply address
    // resolves one: the dedup check and the anchor lookup run bypassed, and
    // everything after runs under the application's tenant.
    alreadyStored: async (emailId) =>
      runWithDbContext({ bypass: true }, async () =>
        (await prisma.message.findUnique({
          where: { resendId: emailId },
          select: { id: true },
        })) !== null,
      ),

    findApplication: (id) =>
      runWithDbContext({ bypass: true }, async () =>
        prisma.application.findUnique({
          where: { id },
          select: { id: true, tenantId: true, email: true },
        }),
      ),

    fetchMail: async (emailId) => {
      const { data, error } = await resend.emails.receiving.get(emailId);
      if (error || !data) {
        logger.error({ emailId, error }, "Inbound: could not fetch mail");
        return null;
      }
      return {
        from: data.from,
        to: data.to,
        subject: data.subject,
        text: data.text,
        html: data.html,
      };
    },

    store: async (row) => {
      try {
        await runWithDbContext({ tenantId: row.tenantId }, async () => {
          await prisma.message.create({ data: { ...row, direction: "IN" } });
        });
        return true;
      } catch (err) {
        // A concurrent delivery stored it first: the unique id says so.
        if ((err as { code?: string }).code === "P2002") return false;
        throw err;
      }
    },

    notify: async (row) => {
      try {
        await runWithDbContext({ tenantId: row.tenantId }, async () => {
          const application = await prisma.application.findUnique({
            where: { id: row.applicationId },
            select: { name: true, job: { select: { title: true } } },
          });
          const recipients = await noticeRecipients(row.applicationId);
          for (const to of recipients) {
            await sendReplyNotice({
              to,
              applicantName: application?.name ?? row.fromAddr,
              jobTitle: application?.job?.title ?? "General Position",
              subject: row.subject,
              text: row.text,
              url: `${APP_URL}/recruiter/applications/${row.applicationId}?tab=messages`,
            });
          }
        });
      } catch (err) {
        // The reply is stored and shows in the to-do list; a failed copy must not
        // make the provider send the webhook again.
        logger.error({ applicationId: row.applicationId, err }, "Inbound: notice failed");
      }
    },
  };
}
