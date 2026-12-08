import { withDbContextScope } from "@/lib/db-context";
import type { ApplicantTab, SentItem } from "@/components/applicants/applicant-view";
import DocumentPanel from "@/components/applicants/document-panel";
import { loadApplications } from "@/lib/application-data";
import { outboundAuthor } from "@/lib/conversation";
import { requirePageTenant } from "@/lib/page-guard";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import RecruiterApplicantView from "./RecruiterApplicantView";

const TABS: ApplicantTab[] = ["summary", "cv", "cover-letter", "messages"];

const EMAIL_LABELS: Record<string, string> = {
  APPLIED: "Application received",
  SHORTLISTED: "Interview invitation",
  REJECTED: "Application declined",
  ACCEPTED: "Application accepted",
  DATA_RETENTION_WARNING: "Data retention notice",
};

/**
 * One applicant: summary, CV, cover letter and messages on a single page.
 * `?tab=cv` opens a given tab, so links from the Board and the list land on it;
 * `&compose=interview` also opens the invitation draft, for the to-do that asks for it.
 */
export default withDbContextScope(async function ApplicantPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; compose?: string }>;
}) {
  const { session, active } = await requirePageTenant();
  const isAdmin = active.membership.role === "ADMIN";
  const currentUserId = session.user?.id;

  const { id } = await params;
  const { tab, compose } = await searchParams;

  const [application] = await loadApplications({
    tenantId: active.tenant.id,
    applicationId: id,
    ownerId: !isAdmin && currentUserId ? currentUserId : undefined,
  });
  if (!application) notFound();

  const [texts, logs, messages] = await Promise.all([
    prisma.application.findFirst({
      where: { id, tenantId: active.tenant.id },
      select: { resumeText: true, coverLetterText: true },
    }),
    prisma.emailLog.findMany({
      where: { applicationId: id },
      orderBy: { sentAt: "desc" },
      select: { id: true, type: true, sentAt: true, resendId: true },
    }),
    prisma.message.findMany({
      where: { applicationId: id, tenantId: active.tenant.id },
      select: {
        id: true,
        direction: true,
        fromAddr: true,
        subject: true,
        text: true,
        createdAt: true,
        readAt: true,
        resendId: true,
        sentBy: true,
      },
    }),
  ]);

  // Mail sent before conversations were kept has only its log row: show it too.
  const stored = new Set(messages.map((m) => m.resendId).filter(Boolean));
  const conversation: SentItem[] = [
    ...messages.map((m) => ({
      id: m.id,
      subject: m.subject,
      body: m.text,
      sentAt: m.createdAt.toISOString(),
      ...(m.direction === "IN"
        ? { direction: "in" as const, from: m.fromAddr, unread: m.readAt === null }
        : { direction: "out" as const, author: outboundAuthor(m.sentBy, session.user?.email) }),
    })),
    ...logs
      .filter((log) => !log.resendId || !stored.has(log.resendId))
      .map((log) => ({
        id: log.id,
        subject: EMAIL_LABELS[log.type] ?? log.type,
        sentAt: log.sentAt.toISOString(),
        direction: "out" as const,
        // Sent before messages were kept, so who wrote it is not known.
        author: "Your organisation",
      })),
  ].sort((a, b) => b.sentAt.localeCompare(a.sentAt));

  return (
    <div className="min-h-[89vh] bg-background">
      <RecruiterApplicantView
        application={application}
        jobHref={application.jobId ? `/recruiter/jobs/${application.jobId}/overview` : null}
        sent={conversation}
        initialTab={TABS.find((t) => t === tab) ?? "summary"}
        initialDraft={compose === "interview" ? "INTERVIEW" : undefined}
        cv={
          <DocumentPanel
            title="CV"
            text={texts?.resumeText ?? ""}
            downloadHref={application.resumePath}
          />
        }
        coverLetter={
          <DocumentPanel
            title="Cover letter"
            text={texts?.coverLetterText ?? ""}
            downloadHref={application.coverLetterPath}
          />
        }
      />
    </div>
  );
});
