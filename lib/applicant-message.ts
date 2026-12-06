import { EmailType } from "@/generated/client";
import { BOOKING_URL_KEY, buildBookingUrl } from "@/lib/booking";
import { getStatusPageUrl, getUnsubscribeUrl } from "@/lib/email";
import { COMPANY_NAME } from "@/lib/brand";
import type { MessageKind } from "@/lib/message-kind";
import { draftMessage, type MessageFrame } from "@/lib/message-layout";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

/**
 * What a recruiter sends an applicant by hand. Moving a card on the Board sends
 * nothing; these are separate, explicit steps.
 */
export const messageKindSchema = z.enum(["REPLY", "INTERVIEW", "REJECTION"]);
export type { MessageKind };

/** A reply is conversation, not a hiring step, so it gets no EmailLog type. */
export const EMAIL_TYPE_FOR_KIND: Record<MessageKind, EmailType | null> = {
  REPLY: null,
  INTERVIEW: EmailType.SHORTLISTED,
  REJECTION: EmailType.REJECTED,
};

export async function bookingBaseUrl(tenantId: string): Promise<string | null> {
  const setting = await prisma.setting.findUnique({
    where: { tenantId_key: { tenantId, key: BOOKING_URL_KEY } },
    select: { value: true },
  });
  return setting?.value.trim() ? setting.value.trim() : null;
}

export type PreparedMessage = {
  to: string;
  optedOut: boolean;
  /** What the recruiter starts from; they may change all of it. */
  subject: string;
  body: string;
  /** An interview invitation was drafted without a booking link to put in it. */
  bookingLinkMissing: boolean;
  frame: MessageFrame;
};

/**
 * The message a recruiter would start from. An interview invitation uses the
 * organisation's booking link when it has one; without it the draft carries a
 * placeholder the recruiter replaces with their own link.
 */
export async function prepareApplicantMessage(input: {
  applicationId: string;
  tenantId: string;
  kind: MessageKind;
  /** Overrides the organisation's setting, for the demo. */
  bookingBase?: string | null;
}): Promise<
  | ({ ok: true } & PreparedMessage)
  | { ok: false; reason: "not-found" }
> {
  const application = await prisma.application.findFirst({
    where: { id: input.applicationId, tenantId: input.tenantId },
    select: {
      name: true,
      email: true,
      emailOptOut: true,
      job: { select: { title: true } },
      tenant: { select: { name: true } },
      messages: { orderBy: { createdAt: "desc" }, select: { subject: true, direction: true }, take: 20 },
    },
  });
  if (!application) return { ok: false, reason: "not-found" };

  let bookingUrl: string | undefined;
  if (input.kind === "INTERVIEW") {
    const base = input.bookingBase ?? (await bookingBaseUrl(input.tenantId));
    if (base) bookingUrl = buildBookingUrl(base, application);
  }

  const companyName = application.tenant?.name ?? COMPANY_NAME;
  const draft = draftMessage(input.kind, {
    name: application.name,
    jobTitle: application.job?.title ?? "General Position",
    companyName,
    bookingUrl,
    // The applicant's newest mail if there is one, else the newest we sent.
    latestSubject: (application.messages.find((m) => m.direction === "IN") ?? application.messages[0])?.subject,
  });

  return {
    ok: true,
    to: application.email,
    optedOut: application.emailOptOut,
    ...draft,
    bookingLinkMissing: input.kind === "INTERVIEW" && !bookingUrl,
    frame: {
      companyName,
      statusUrl: getStatusPageUrl(input.applicationId),
      unsubscribeUrl: getUnsubscribeUrl(input.applicationId),
    },
  };
}
