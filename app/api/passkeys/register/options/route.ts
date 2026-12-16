import { isDemoAccountEmail } from "@/lib/demo-account";
import { auth } from "@/lib/auth";
import logger from "@/lib/logger";
import { issueChallenge, parseTransports } from "@/lib/passkeys.server";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit } from "@/lib/rate-limit";
import { relyingParty } from "@/lib/relying-party";
import { passkeyOptionsSchema } from "@/lib/schemas";
import { generateRegistrationOptions } from "@simplewebauthn/server";
import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";

/** POST { password }: the options for creating a passkey on this account. */
export async function POST(req: NextRequest): Promise<NextResponse> {
  const sessionUser = (await auth())?.user;
  const userId = sessionUser?.id;
  if (isDemoAccountEmail(sessionUser?.email)) {
    return NextResponse.json({ error: "Passkeys are unavailable for the demo account." }, { status: 403 });
  }
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rp = relyingParty();
  if (!rp) {
    logger.error("Passkeys: APP_URL is not set");
    return NextResponse.json({ error: "Passkeys are not available right now." }, { status: 503 });
  }

  const limit = consumeRateLimit("passkey:confirm", userId, 5, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait a few minutes." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  const parsed = passkeyOptionsSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter your password." }, { status: 400 });
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, password: true, passkeys: { select: { id: true, transports: true } } },
  });
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await bcrypt.compare(parsed.data.password, user.password))) {
    return NextResponse.json({ error: "That password is not correct." }, { status: 403 });
  }

  const options = await generateRegistrationOptions({
    rpName: rp.name,
    rpID: rp.rpID,
    userID: new TextEncoder().encode(user.id),
    userName: user.email,
    userDisplayName: user.email,
    attestationType: "none",
    excludeCredentials: user.passkeys.map((p) => ({ id: p.id, transports: parseTransports(p.transports) })),
    // Discoverable, so signing in needs no email first.
    authenticatorSelection: { residentKey: "required", userVerification: "required" },
  });
  await issueChallenge("register", user.id, options.challenge);
  return NextResponse.json(options);
}
