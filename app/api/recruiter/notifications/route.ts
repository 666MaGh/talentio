import { prisma } from "@/lib/prisma";
import { authoriseRecruiter } from "@/lib/recruiter-access";
import { NextResponse } from "next/server";
import { z } from "zod";

const bodySchema = z.object({ notifyOnReply: z.boolean() });

/** Whether the signed-in member gets a mail copy when an applicant replies. */
export async function PATCH(req: Request) {
  const guard = await authoriseRecruiter();
  if ("error" in guard) return guard.error;
  const userId = guard.session.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Session is stale. Please sign in again." }, { status: 401 });
  }

  const body = bodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }

  const { count } = await prisma.membership.updateMany({
    where: { tenantId: guard.tenantId, userId },
    data: { notifyOnReply: body.data.notifyOnReply },
  });
  if (count === 0) {
    return NextResponse.json({ error: "Membership not found" }, { status: 404 });
  }
  return NextResponse.json({ notifyOnReply: body.data.notifyOnReply });
}
