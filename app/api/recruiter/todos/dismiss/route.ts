import { prisma } from "@/lib/prisma";
import { authoriseRecruiter } from "@/lib/recruiter-access";
import { TODO_KINDS } from "@/lib/todos";
import { NextResponse } from "next/server";
import { z } from "zod";

const bodySchema = z.object({
  applicationId: z.string().min(1),
  // A reply is cleared by reading it, never dropped.
  kind: z.enum(TODO_KINDS).exclude(["REPLY"]),
});

/** Drops one to-do without doing it. Moving the card brings the list back to date. */
export async function POST(req: Request) {
  const guard = await authoriseRecruiter();
  if ("error" in guard) return guard.error;

  const body = bodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }

  const application = await prisma.application.findFirst({
    where: {
      id: body.data.applicationId,
      tenantId: guard.tenantId,
      ...(guard.ownerId ? { job: { is: { createdById: guard.ownerId } } } : {}),
    },
    select: { id: true },
  });
  if (!application) {
    return NextResponse.json(
      { error: "Application not found" },
      { status: 404 },
    );
  }

  await prisma.todoDismissal.upsert({
    where: {
      applicationId_kind: {
        applicationId: application.id,
        kind: body.data.kind,
      },
    },
    create: { applicationId: application.id, kind: body.data.kind },
    update: {},
  });
  return NextResponse.json({ status: "dismissed" });
}
