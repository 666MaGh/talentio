import { auth } from "@/lib/auth";
import { updateDbContext, withDbContextScope } from "@/lib/db-context";
import { verifyInviteToken } from "@/lib/invite-token";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit } from "@/lib/rate-limit";
import { setActiveTenant } from "@/lib/tenant";
import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/invite/accept
 *
 * Accepts a membership invitation. The signed token names one account; only
 * that account, while signed in, can turn it into a Membership. Accepting
 * twice is a no-op, so a reopened link or a retried request changes nothing.
 */
export const POST = withDbContextScope(async function POST(req: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user?.id;
  if (!userId) {
    return NextResponse.json(
      { error: "Session is stale. Please sign in again." },
      { status: 401 },
    );
  }

  updateDbContext({ userId });

  const limit = consumeRateLimit("invite-accept", userId, 10, 60 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many attempts. Try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  const body = await req.json().catch(() => null);
  const token = typeof body?.token === "string" ? body.token : null;
  const payload = token ? verifyInviteToken(token) : null;
  if (!payload) {
    return NextResponse.json(
      { error: "This invitation is wrong or has expired." },
      { status: 400 },
    );
  }

  if (payload.userId !== userId) {
    return NextResponse.json(
      { error: "This invitation was sent to another account." },
      { status: 403 },
    );
  }

  const tenant = await prisma.tenant.findUnique({
    where: { id: payload.tenantId },
    select: { name: true },
  });
  if (!tenant) {
    return NextResponse.json(
      { error: "The organisation no longer exists." },
      { status: 404 },
    );
  }

  const existing = await prisma.membership.findUnique({
    where: { tenantId_userId: { tenantId: payload.tenantId, userId } },
    select: { id: true },
  });
  if (!existing) {
    await prisma.membership.create({
      data: { tenantId: payload.tenantId, userId, role: payload.role },
    });
  }
  await setActiveTenant(payload.tenantId);

  return NextResponse.json({ ok: true, tenantName: tenant.name });
});
