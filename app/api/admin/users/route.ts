import { withDbContextScope } from "@/lib/db-context";
import { auth } from "@/lib/auth";
import { createInviteToken } from "@/lib/invite-token";
import { sendMembershipInvite } from "@/lib/email";
import { prisma } from "@/lib/prisma";
import { getActiveTenant } from "@/lib/tenant";
import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const APP_URL = process.env.APP_URL ?? "http://localhost:3000";

/**
 * Users are global (one login per email) but membership is per tenant. The list
 * shows the role the person has *in the active tenant*, not on their user row.
 */
async function requireTenantAdmin() {
  const session = await auth();
  if (!session) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };

  const active = await getActiveTenant();
  if (!active) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  if (active.membership.role !== "ADMIN") {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { session, active };
}

export const GET = withDbContextScope(async function GET() {
  const { error } = await requireTenantAdmin();
  if (error) return error;

  const active = (await getActiveTenant())!;
  const memberships = await prisma.membership.findMany({
    where: { tenantId: active.tenant.id },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      role: true,
      createdAt: true,
      user: { select: { id: true, email: true } },
    },
  });

  return NextResponse.json(
    memberships.map((m) => ({
      id: m.user.id,
      membershipId: m.id,
      email: m.user.email,
      role: m.role,
      createdAt: m.createdAt,
    })),
  );
});

const createSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(["RECRUITER", "ADMIN"]).default("RECRUITER"),
});

export const POST = withDbContextScope(async function POST(req: NextRequest) {
  const { error } = await requireTenantAdmin();
  if (error) return error;

  const active = (await getActiveTenant())!;
  const tenantId = active.tenant.id;

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { email, password, role } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    // The email is already a login. If that person is not in this tenant yet,
    // adding them here is an invite rather than a conflict — the password is
    // theirs to keep.
    const alreadyMember = await prisma.membership.findUnique({
      where: { tenantId_userId: { tenantId, userId: existing.id } },
      select: { id: true },
    });
    if (alreadyMember) {
      return NextResponse.json({ error: "This person is already in your organisation" }, { status: 409 });
    }

    // The email is already a login, so their password stays theirs: invite
    // instead of adding, and let them accept with their own credentials.
    // The link is also returned so a deployment without a mail provider can
    // hand it over some other way; it is accepted only while signed in as
    // that account.
    const inviteUrl = `${APP_URL}/invite?token=${createInviteToken({
      userId: existing.id,
      tenantId,
      role,
    })}`;
    await sendMembershipInvite({
      to: existing.email,
      orgName: active.tenant.name,
      role,
      url: inviteUrl,
    });
    return NextResponse.json(
      { invited: true, email: existing.email, role, inviteUrl },
      { status: 202 },
    );
  }

  const hashed = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: {
      email,
      password: hashed,
      role,
      memberships: { create: { tenantId, role } },
    },
    select: { id: true, email: true, role: true, createdAt: true },
  });
  return NextResponse.json(user, { status: 201 });
});