import { prisma } from "@/lib/prisma";
import { runWithDbContext } from "@/lib/db-context";
import { DEFAULT_EMAIL_TEMPLATES } from "@/lib/email-templates";
import { consumeRateLimit, getRequestIp } from "@/lib/rate-limit";
import { signupSchema } from "@/lib/schemas";
import { TENANT_COOKIE } from "@/lib/tenant-shared";
import { generateSlug } from "@/lib/utils";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/signup  { email, password, orgName }
 *
 * Creates an account and an organisation in one step, and makes the caller its
 * first admin. This is the only way a new tenant comes into existence: the
 * tenant switcher deliberately has no "new organisation" action.
 *
 * There is no email verification, because the deployment has no mail provider
 * configured. An attacker who can guess an address can still only claim it if
 * it has not been registered yet.
 */
const WINDOW_MS = 60 * 60 * 1000;
const IP_LIMIT = 5;
const EMAIL_LIMIT = 3;

export async function POST(req: NextRequest) {
  const ipLimit = consumeRateLimit(
    "signup:ip",
    getRequestIp(req.headers),
    IP_LIMIT,
    WINDOW_MS,
  );
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: "Too many sign-up attempts. Please try again later." },
      { status: 429, headers: { "Retry-After": String(ipLimit.retryAfterSeconds) } },
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 },
    );
  }

  const email = parsed.data.email.trim().toLowerCase();

  const emailLimit = consumeRateLimit("signup:email", email, EMAIL_LIMIT, WINDOW_MS);
  if (!emailLimit.allowed) {
    return NextResponse.json(
      { error: "Too many sign-up attempts for this email. Please try again later." },
      { status: 429, headers: { "Retry-After": String(emailLimit.retryAfterSeconds) } },
    );
  }

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (existing) {
    return NextResponse.json(
      { error: "An account with that email already exists. Try signing in instead." },
      { status: 409 },
    );
  }

  const orgName = parsed.data.orgName.trim();

  // The slug is part of every public job URL, so it has to be unique and
  // stable. Two companies with the same name get a numeric suffix.
  const base = generateSlug(orgName) || "org";
  let slug = base;
  let n = 2;
  while (await prisma.tenant.findUnique({ where: { slug }, select: { id: true } })) {
    slug = `${base}-${n++}`;
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);

  // A new account bootstraps its own organisation: there is no tenant context
  // yet by definition, so this one create runs bypassed. It creates only rows
  // that belong together and reads nothing that exists.
  const tenant = await runWithDbContext({ bypass: true }, () =>
    prisma.tenant
      .create({
      data: {
        name: orgName,
        slug,
        isTrial: true,
        memberships: {
          create: {
            role: "ADMIN",
            user: { create: { email, password: passwordHash, role: "ADMIN" } },
          },
        },
        // Without these, every candidate email would be silently skipped:
        // sendApplicationEmail() looks the template up per tenant.
        emailTemplates: {
          create: DEFAULT_EMAIL_TEMPLATES.map((t) => ({
            type: t.type,
            subject: t.subject,
            body: t.body,
          })),
        },
      },
      select: { id: true, name: true, slug: true },
    })
      // Only a unique-constraint violation means "someone got here first".
      // Anything else is a real failure and must not be reported as a conflict.
      .catch((e: unknown) => {
        if ((e as { code?: string })?.code === "P2002") return null;
        throw e;
      }),
  );

  if (!tenant) {
    return NextResponse.json(
      { error: "An account with that email already exists. Try signing in instead." },
      { status: 409 },
    );
  }

  // Land the new admin in their own organisation. The cookie is checked against
  // the user's memberships on every read, so it cannot be used to reach a
  // tenant they do not belong to.
  const cookieStore = await cookies();
  cookieStore.set(TENANT_COOKIE, tenant.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  return NextResponse.json({ ok: true, tenant }, { status: 201 });
}