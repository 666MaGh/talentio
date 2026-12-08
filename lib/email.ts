import { EmailType } from "@/generated/client";
import { COMPANY_NAME } from "@/lib/brand";
import { isDemoApplication } from "@/lib/demo";
import logger from "@/lib/logger";
import { DEFAULT_EMAIL_TEMPLATES } from "@/lib/email-templates";
import { prisma } from "@/lib/prisma";
import { excerpt, htmlToText } from "@/lib/mail-text";
import { createStatusToken, createUnsubscribeToken } from "@/lib/public-tokens";
import { replyAddressFor } from "@/lib/reply-address";
import { Resend } from "resend";

const APP_URL = process.env.APP_URL ?? "http://localhost:3000";
const FROM = process.env.EMAIL_FROM ?? "noreply@talentio.cloud";

function getResend() {
  const key = process.env.RESEND_API_KEY;
  if (!key) return null;
  return new Resend(key);
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** Plain substitution, for the subject line. */
function interpolate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] ?? `{{${key}}}`);
}

/**
 * Substitution into HTML. An applicant chooses their own name, so every value
 * is escaped before it lands in the markup.
 */
function interpolateHtml(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) =>
    key in vars ? escapeHtml(vars[key]) : `{{${key}}}`,
  );
}

export function getStatusPageUrl(applicationId: string): string {
  return `${APP_URL}/status/${createStatusToken(applicationId)}`;
}

export function getUnsubscribeUrl(applicationId: string): string {
  return `${APP_URL}/api/unsubscribe?token=${createUnsubscribeToken(applicationId)}`;
}

interface SendEmailOptions {
  applicationId: string;
  type: EmailType;
  /** Extra template variables, such as `bookingUrl` for an interview invitation. */
  extraVars?: Record<string, string>;
}

export type RenderedEmail = {
  to: string;
  subject: string;
  html: string;
  /** The message without the footer, as stored in the conversation. */
  text: string;
  optedOut: boolean;
};

/**
 * Builds the email for `type` without sending it: the stored template for the
 * organisation, or the built-in default when it has none. Used by the sender
 * and by the preview a recruiter sees before sending.
 *
 * A stored template that predates `extraVars` (an old shortlist template has no
 * `{{bookingUrl}}`) would silently drop them, so it is skipped in favour of the
 * default.
 */
export async function renderApplicationEmail({
  applicationId,
  type,
  extraVars = {},
}: SendEmailOptions): Promise<RenderedEmail | null> {
  const application = await prisma.application.findUnique({
    where: { id: applicationId },
    include: { job: true, tenant: { select: { name: true } } },
  });
  if (!application) return null;

  const stored = await prisma.emailTemplate.findUnique({
    where: { tenantId_type: { tenantId: application.tenantId, type } },
  });
  const fallback = DEFAULT_EMAIL_TEMPLATES.find((t) => t.type === type);
  const needed = Object.keys(extraVars).map((key) => `{{${key}}}`);
  const storedFits = stored && needed.every((token) => stored.body.includes(token));
  const template = storedFits ? stored : fallback;
  if (!template) return null;

  const retentionSetting = await prisma.setting.findUnique({
    where: { tenantId_key: { tenantId: application.tenantId, key: "RETENTION_DAYS" } },
  });
  const retentionDays = retentionSetting ? parseInt(retentionSetting.value, 10) : 90;
  const retentionDate = new Date(application.appliedAt);
  retentionDate.setDate(retentionDate.getDate() + retentionDays);

  const vars: Record<string, string> = {
    // Template variable names are part of the stored, admin-editable templates.
    candidateName: application.name,
    jobTitle: application.job?.title ?? "General Position",
    // The tenant's own name, so each organisation's emails carry its branding.
    companyName: application.tenant?.name ?? COMPANY_NAME,
    statusPageUrl: getStatusPageUrl(applicationId),
    retentionDate: retentionDate.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }),
    ...extraVars,
  };

  const unsubscribeFooter = `<p style="font-size:11px;color:#9ca3af;margin-top:24px;text-align:center;">
    You received this email because you applied for a position via ${escapeHtml(vars.companyName)}.<br>
    <a href="${getUnsubscribeUrl(applicationId)}" style="color:#9ca3af;">Unsubscribe</a> from application updates.
  </p>`;

  return {
    to: application.email,
    subject: interpolate(template.subject, vars),
    html: `${interpolateHtml(template.body, vars)}${unsubscribeFooter}`,
    text: htmlToText(interpolateHtml(template.body, vars)),
    optedOut: application.emailOptOut,
  };
}

export type SendResult =
  | { status: "sent" }
  | {
      status: "skipped";
      reason: "no-provider" | "opted-out" | "not-found" | "demo";
    };

/**
 * Sends a transactional email about an Application, based on the stored
 * template for `type`.
 *
 * Respects `emailOptOut` — except for DATA_RETENTION_WARNING which is always
 * dispatched as a legal GDPR obligation.
 *
 * Throws on send failure so Inngest can retry the step.
 */
export async function sendApplicationEmail({
  applicationId,
  type,
  extraVars,
}: SendEmailOptions): Promise<SendResult> {
  // The demo organisation is published for anyone to walk through, so its mail
  // would go to fictional applicants at addresses nobody reads. Checked before
  // the provider so a missing key cannot mask it.
  if (await isDemoApplication(applicationId)) {
    logger.info({ applicationId, type }, "Email: demo organisation, skipping");
    return { status: "skipped", reason: "demo" };
  }

  const resend = getResend();
  if (!resend) {
    logger.warn({ applicationId, type }, "Email: RESEND_API_KEY not set, skipping");
    return { status: "skipped", reason: "no-provider" };
  }

  const email = await renderApplicationEmail({ applicationId, type, extraVars });
  if (!email) {
    logger.warn({ applicationId, type }, "Email: application or template missing, skipping");
    return { status: "skipped", reason: "not-found" };
  }

  if (email.optedOut && type !== EmailType.DATA_RETENTION_WARNING) {
    logger.info({ applicationId, type }, "Email: applicant opted out, skipping");
    return { status: "skipped", reason: "opted-out" };
  }

  return deliverEmail({
    applicationId,
    type,
    to: email.to,
    subject: email.subject,
    html: email.html,
    text: email.text,
  });
}

/**
 * Hands a finished email to the provider and records it. Throws on failure so
 * a durable job can retry the step.
 *
 * Replies go to the application's own address (see lib/reply-address.ts), so
 * they come back into the system. Only when no inbound domain is configured do
 * they go to `replyTo`, the recruiter's own address.
 */
export async function deliverEmail({
  applicationId,
  type,
  to,
  subject,
  html,
  text,
  replyTo,
  sentBy,
}: {
  applicationId: string;
  /** The hiring step this mail is, or null for a message in the conversation. */
  type: EmailType | null;
  to: string;
  subject: string;
  html: string;
  /** The message as plain text, kept in the conversation. Derived from `html` when absent. */
  text?: string;
  /** Fallback reply-to when there is no inbound domain, such as the recruiter who wrote. */
  replyTo?: string;
  /** The recruiter who wrote it, for the record. Absent for automatic mail. */
  sentBy?: string;
}): Promise<SendResult> {
  // Nothing leaves the demo organisation, whoever asked for it.
  if (await isDemoApplication(applicationId)) {
    logger.info({ applicationId, type }, "Email: demo organisation, skipping");
    return { status: "skipped", reason: "demo" };
  }

  const resend = getResend();
  if (!resend) {
    logger.warn({ applicationId, type }, "Email: RESEND_API_KEY not set, skipping");
    return { status: "skipped", reason: "no-provider" };
  }

  const reply = replyAddressFor(applicationId) ?? replyTo;
  let resendId: string | null = null;

  try {
    const { data, error } = await resend.emails.send({
      from: FROM,
      to,
      subject,
      html,
      ...(reply ? { replyTo: reply } : {}),
    });

    if (error) throw new Error(error.message);
    resendId = data?.id ?? null;

    if (type) {
      await prisma.emailLog.create({
        data: { applicationId, type, resendId },
      });
    }

    logger.info({ applicationId, type, resendId: data?.id }, "Email: sent");
  } catch (err) {
    logger.error({ applicationId, type, err }, "Email: send failed");
    throw err; // Re-throw so Inngest retries the step
  }

  // The mail is out. Keeping the conversation must never make a retry send it twice.
  await recordOutbound({
    applicationId,
    to,
    subject,
    text: text ?? htmlToText(html),
    sentBy,
    resendId,
  });
  return { status: "sent" };
}

async function recordOutbound(input: {
  applicationId: string;
  to: string;
  subject: string;
  text: string;
  sentBy?: string;
  resendId: string | null;
}) {
  try {
    const application = await prisma.application.findUnique({
      where: { id: input.applicationId },
      select: { tenantId: true },
    });
    if (!application) return;
    await prisma.message.create({
      data: {
        tenantId: application.tenantId,
        applicationId: input.applicationId,
        direction: "OUT",
        fromAddr: FROM,
        toAddr: input.to,
        subject: input.subject,
        text: input.text,
        sentBy: input.sentBy ?? null,
        resendId: input.resendId,
      },
    });
  } catch (err) {
    logger.error({ applicationId: input.applicationId, err }, "Email: could not store message");
  }
}

/**
 * Tells a recruiter that an applicant replied: who, which listing, the first
 * lines, and a link to the conversation. It has no reply-to on purpose, so an
 * answer to the copy cannot reach the applicant outside the record.
 * Never throws for a missing provider; the reply is stored either way.
 */
export async function sendReplyNotice(input: {
  to: string;
  applicantName: string;
  jobTitle: string;
  subject: string;
  text: string;
  url: string;
}): Promise<void> {
  const resend = getResend();
  if (!resend) {
    logger.warn("Email: RESEND_API_KEY not set, reply notice not sent");
    return;
  }
  const lines = escapeHtml(excerpt(input.text)).replaceAll("\n", "<br>");
  const { error } = await resend.emails.send({
    from: FROM,
    to: input.to,
    subject: `Reply from ${input.applicantName}: ${input.subject}`,
    html: `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.5;color:#111827;">
  <p><strong>${escapeHtml(input.applicantName)}</strong> replied about <strong>${escapeHtml(input.jobTitle)}</strong>.</p>
  <blockquote style="margin:16px 0;padding:0 0 0 12px;border-left:3px solid #d1d5db;color:#374151;">${lines}</blockquote>
  <p><a href="${escapeHtml(input.url)}" style="color:#1e3a8a;">Open the conversation</a> to read it.</p>
  <p style="font-size:12px;color:#6b7280;">This is a copy from ${escapeHtml(COMPANY_NAME)}. Replying to this mail does not reach the applicant.</p>
</div>`,
  });
  if (error) throw new Error(error.message);
}

/**
 * Tells an existing Talentio user they were invited to an organisation.
 * Nothing is added to their account until they open the link while signed in
 * as themselves. Never throws for a missing provider; the admin sees the
 * invitation link in the API response either way.
 */
export async function sendMembershipInvite(input: {
  to: string;
  orgName: string;
  role: string;
  url: string;
}): Promise<void> {
  const resend = getResend();
  if (!resend) {
    logger.warn("Email: RESEND_API_KEY not set, membership invite not sent");
    return;
  }
  const { error } = await resend.emails.send({
    from: FROM,
    to: input.to,
    subject: `Join ${input.orgName} on Talentio`,
    html: `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.5;color:#111827;">
  <p>You have been invited to join <strong>${escapeHtml(input.orgName)}</strong> as ${input.role === "ADMIN" ? "an administrator" : "a recruiter"}.</p>
  <p><a href="${escapeHtml(input.url)}" style="color:#1e3a8a;">Accept the invitation</a>. The link works for seven days.</p>
  <p style="font-size:12px;color:#6b7280;">If you were not expecting this, ignore the mail — nothing is added to your account until you accept.</p>
</div>`,
  });
  if (error) throw new Error(error.message);
}
