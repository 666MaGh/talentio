import { withDbContextScope } from "@/lib/db-context";
import { auth } from "@/lib/auth";
import {
  EMAIL_TYPE_FOR_KIND,
  messageKindSchema,
  prepareApplicantMessage,
} from "@/lib/applicant-message";
import { deliverEmail } from "@/lib/email";
import { BOOKING_PLACEHOLDER, messageHtml } from "@/lib/message-layout";
import logger from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { getActiveTenant } from "@/lib/tenant";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

/**
 * Previews and sends what a recruiter writes to an applicant by hand: their own
 * message or reply, an interview invitation (with the organisation's booking
 * link) or a rejection. Same access rule as moving the application: an admin,
 * or the recruiter who owns the listing.
 */
async function authorise(applicationId: string) {
  const session = await auth();
  if (!session) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  const active = await getActiveTenant();
  if (!active) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  const isAdmin = active.membership.role === "ADMIN";
  const currentUserId = session.user?.id;
  if (!isAdmin && !currentUserId) {
    return {
      error: NextResponse.json(
        { error: "Session is stale. Please sign in again." },
        { status: 401 },
      ),
    };
  }

  const application = await prisma.application.findFirst({
    where: { id: applicationId, tenantId: active.tenant.id },
    select: { id: true, emailOptOut: true, job: { select: { createdById: true } } },
  });
  if (!application) {
    return { error: NextResponse.json({ error: "Application not found" }, { status: 404 }) };
  }
  if (!isAdmin && application.job?.createdById !== currentUserId) {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { active, application, session };
}

const REASONS = {
  "not-found": "Application not found.",
} as const;

const NO_BOOKING_LINK =
  "No booking link is saved under Settings. Replace [booking link] with your own link, or save one under Settings.";

export const GET = withDbContextScope(async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const guard = await authorise(id);
  if (guard.error) return guard.error;

  const kind = messageKindSchema.safeParse(req.nextUrl.searchParams.get("kind"));
  if (!kind.success) {
    return NextResponse.json({ error: "Unknown message type" }, { status: 400 });
  }

  const prepared = await prepareApplicantMessage({
    applicationId: id,
    tenantId: guard.active.tenant.id,
    kind: kind.data,
  });
  if (!prepared.ok) {
    return NextResponse.json({
      canSend: false,
      note: REASONS[prepared.reason],
      subject: "",
      body: "",
      frame: null,
    });
  }
  return NextResponse.json({
    canSend: !prepared.optedOut,
    note: prepared.optedOut
      ? "This applicant has opted out of email, so nothing will be sent."
      : prepared.bookingLinkMissing
        ? NO_BOOKING_LINK
        : undefined,
    subject: prepared.subject,
    body: prepared.body,
    frame: prepared.frame,
  });
});

const bodySchema = z.object({
  kind: messageKindSchema,
  subject: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(10_000),
});

export const POST = withDbContextScope(async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const guard = await authorise(id);
  if (guard.error) return guard.error;

  const body = bodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }

  const prepared = await prepareApplicantMessage({
    applicationId: id,
    tenantId: guard.active.tenant.id,
    kind: body.data.kind,
  });
  if (!prepared.ok) {
    return NextResponse.json({ error: REASONS[prepared.reason] }, { status: 422 });
  }

  if (prepared.optedOut) {
    return NextResponse.json(
      { error: "This applicant has opted out of email." },
      { status: 422 },
    );
  }
  if (body.data.body.includes(BOOKING_PLACEHOLDER)) {
    return NextResponse.json(
      { error: "Replace [booking link] with a real link before sending." },
      { status: 422 },
    );
  }

  try {
    const result = await deliverEmail({
      applicationId: id,
      type: EMAIL_TYPE_FOR_KIND[body.data.kind],
      to: prepared.to,
      subject: body.data.subject,
      html: messageHtml(prepared.frame, body.data.body),
      text: body.data.body,
      // Used only while no inbound domain is set up; otherwise the reply comes
      // back to the application.
      replyTo: guard.session.user?.email ?? undefined,
      sentBy: guard.session.user?.email ?? undefined,
    });
    if (result.status === "skipped") {
      return NextResponse.json(
        { error: "Email is not configured on this server, so nothing was sent." },
        { status: 422 },
      );
    }
  } catch (err) {
    logger.error({ id, kind: body.data.kind, err }, "Message: send failed");
    return NextResponse.json(
      { error: "The email could not be sent. Please try again." },
      { status: 502 },
    );
  }

  logger.info({ id, kind: body.data.kind }, "Message: sent to applicant");
  return NextResponse.json({ status: "sent" });
});
