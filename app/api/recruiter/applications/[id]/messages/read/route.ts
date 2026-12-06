import { prisma } from "@/lib/prisma";
import { authoriseRecruiter } from "@/lib/recruiter-access";
import { NextResponse } from "next/server";

/**
 * Marks the applicant's replies on one application as read, which clears its
 * "New reply" to-do. Same reach as the rest of the app: an admin, or the
 * recruiter who owns the listing.
 */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const guard = await authoriseRecruiter();
  if ("error" in guard) return guard.error;
  const { id } = await params;

  const application = await prisma.application.findFirst({
    where: {
      id,
      tenantId: guard.tenantId,
      ...(guard.ownerId ? { job: { is: { createdById: guard.ownerId } } } : {}),
    },
    select: { id: true },
  });
  if (!application) {
    return NextResponse.json({ error: "Application not found" }, { status: 404 });
  }

  const { count } = await prisma.message.updateMany({
    where: { applicationId: application.id, direction: "IN", readAt: null },
    data: { readAt: new Date() },
  });
  return NextResponse.json({ read: count });
}
