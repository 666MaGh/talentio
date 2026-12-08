import { createHmac, timingSafeEqual } from "crypto";

type InvitePayload = {
  userId: string;
  tenantId: string;
  role: "RECRUITER" | "ADMIN";
  issuedAt: number;
};

// An invitation link is a bearer token for joining an organisation: whoever
// holds it can add the named account as a member by opening it while signed
// in as that account. HMAC-signed with AUTH_SECRET, short-lived, and only
// ever accepted by the account it names.
const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function getTokenSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET is required to generate membership invitations");
  }
  return secret;
}

function sign(encodedPayload: string): string {
  return createHmac("sha256", getTokenSecret())
    .update(encodedPayload)
    .digest("base64url");
}

export function createInviteToken(payload: {
  userId: string;
  tenantId: string;
  role: "RECRUITER" | "ADMIN";
}): string {
  const encodedPayload = Buffer.from(
    JSON.stringify({ ...payload, issuedAt: Date.now() } satisfies InvitePayload),
  ).toString("base64url");
  const signature = sign(encodedPayload);
  return `${encodedPayload}.${signature}`;
}

export function verifyInviteToken(token: string): InvitePayload | null {
  const [encodedPayload, signature] = token.split(".");
  if (!encodedPayload || !signature) return null;

  const expected = Buffer.from(sign(encodedPayload));
  const provided = Buffer.from(signature);
  if (provided.length !== expected.length) return null;
  if (!timingSafeEqual(provided, expected)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8"),
    ) as Partial<InvitePayload>;

    if (
      typeof parsed.userId !== "string" ||
      typeof parsed.tenantId !== "string" ||
      (parsed.role !== "RECRUITER" && parsed.role !== "ADMIN") ||
      typeof parsed.issuedAt !== "number" ||
      Date.now() - parsed.issuedAt > INVITE_TTL_MS ||
      Date.now() - parsed.issuedAt < -60_000
    ) {
      return null;
    }

    return parsed as InvitePayload;
  } catch {
    return null;
  }
}
