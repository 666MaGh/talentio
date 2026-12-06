import logger from "@/lib/logger";
import { issueChallenge } from "@/lib/passkeys.server";
import { consumeRateLimit, getRequestIp } from "@/lib/rate-limit";
import { relyingParty } from "@/lib/relying-party";
import { generateAuthenticationOptions } from "@simplewebauthn/server";
import { NextRequest, NextResponse } from "next/server";

/** POST: the options for signing in with a passkey. Public, so rate limited. */
export async function POST(req: NextRequest): Promise<NextResponse> {
  const rp = relyingParty();
  if (!rp) {
    logger.error("Passkeys: APP_URL is not set");
    return NextResponse.json({ error: "Passkeys are not available right now." }, { status: 503 });
  }

  // The login page asks once on load (autofill) and once per button press.
  const limit = consumeRateLimit("passkey:options", getRequestIp(req.headers), 30, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please wait a few minutes." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  const options = await generateAuthenticationOptions({
    rpID: rp.rpID,
    userVerification: "required",
    // Empty: the browser offers whichever passkeys it holds for this site.
    allowCredentials: [],
  });
  await issueChallenge("login", null, options.challenge);
  return NextResponse.json(options);
}
