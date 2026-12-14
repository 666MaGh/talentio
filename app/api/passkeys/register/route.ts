import { isDemoAccountEmail } from "@/lib/demo-account";
import { auth } from "@/lib/auth";
import logger from "@/lib/logger";
import { takeChallenge } from "@/lib/passkeys";
import { challengeCookie, deleteChallenge } from "@/lib/passkeys.server";
import { prisma } from "@/lib/prisma";
import { relyingParty } from "@/lib/relying-party";
import { passkeyRegistrationSchema } from "@/lib/schemas";
import { verifyRegistrationResponse } from "@simplewebauthn/server";
import { NextRequest, NextResponse } from "next/server";

const FAILED = "The passkey could not be saved. Please try again.";

/** POST { response, name? }: checks the new passkey and saves it. */
export async function POST(req: NextRequest): Promise<NextResponse> {
  const user = (await auth())?.user;
  const userId = user?.id;
  if (isDemoAccountEmail(user?.email)) {
    return NextResponse.json({ error: "Passkeys are unavailable for the demo account." }, { status: 403 });
  }
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rp = relyingParty();
  if (!rp) return NextResponse.json({ error: "Passkeys are not available right now." }, { status: 503 });

  const parsed = passkeyRegistrationSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: FAILED }, { status: 400 });

  const challenge = await takeChallenge(deleteChallenge, await challengeCookie(), "register", userId);
  if (!challenge) {
    return NextResponse.json({ error: "That took too long. Please try again." }, { status: 400 });
  }

  try {
    const result = await verifyRegistrationResponse({
      response: parsed.data.response,
      expectedChallenge: challenge,
      expectedOrigin: rp.origin,
      expectedRPID: rp.rpID,
      requireUserVerification: true,
    });
    if (!result.verified) return NextResponse.json({ error: FAILED }, { status: 400 });

    const { credential, credentialDeviceType, credentialBackedUp } = result.registrationInfo;
    await prisma.passkey.create({
      data: {
        id: credential.id,
        userId,
        publicKey: credential.publicKey,
        counter: credential.counter,
        transports: JSON.stringify(credential.transports ?? []),
        deviceType: credentialDeviceType,
        backedUp: credentialBackedUp,
        name: parsed.data.name || "Passkey",
      },
    });
    logger.info({ userId }, "Passkeys: added");
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    logger.warn({ error: error instanceof Error ? error.message : String(error), userId }, "Passkeys: not saved");
    return NextResponse.json({ error: FAILED }, { status: 400 });
  }
}
