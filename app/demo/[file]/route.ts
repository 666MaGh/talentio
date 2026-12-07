import { auth } from "@/lib/auth";
import { DEMO_TENANT_SLUG } from "@/lib/demo";
import { prisma } from "@/lib/prisma";
import { getActiveTenant } from "@/lib/tenant";
import { NextRequest, NextResponse } from "next/server";

/**
 * The fictional CV behind a seeded demo application.
 *
 * The seeded applications carry the résumé text, but no uploaded file, so the
 * download link on the applicant page would point at nothing. This serves the
 * text the demo already has, for the demo organisation only, to a signed-in
 * member of it.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ file: string }> },
) {
  const { file } = await params;
  const match = /^cv-(.+)\.txt$/.exec(file);
  if (!match) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const session = await auth();
  const active = session ? await getActiveTenant() : null;
  if (!active || active.tenant.slug !== DEMO_TENANT_SLUG) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const application = await prisma.application.findFirst({
    where: { id: match[1], tenantId: active.tenant.id },
    select: { name: true, resumeText: true },
  });
  if (!application?.resumeText) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return new NextResponse(application.resumeText, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": `inline; filename="${application.name} CV.txt"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
    },
  });
}
