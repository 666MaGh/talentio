import { withDbContextScope } from "@/lib/db-context";
import { EmailType } from "@/generated/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getActiveTenant } from "@/lib/tenant";
import { NextResponse } from "next/server";

// The membership role is read per request below, not the role frozen into
// the JWT at sign-in: a demoted admin loses access without a re-login.
export const GET = withDbContextScope(async function GET() {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const active = await getActiveTenant();
  if (!active) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (active.membership.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const templates = await prisma.emailTemplate.findMany({
    where: { tenantId: active.tenant.id },
    orderBy: { type: "asc" },
  });

  // Return a map keyed by type for easy client consumption
  const map = Object.fromEntries(templates.map((t) => [t.type, { subject: t.subject, body: t.body }]));

  // Fill in any missing types with empty defaults
  for (const type of Object.values(EmailType)) {
    if (!map[type]) map[type] = { subject: "", body: "" };
  }

  return NextResponse.json(map);
});
