import {
  CHALLENGE_COOKIE,
  CHALLENGE_TTL_MS,
  type ChallengePurpose,
  type ChallengeRecord,
  type PasskeyLoginDeps,
} from "@/lib/passkeys";
import { prisma } from "@/lib/prisma";
import { verifyAuthenticationResponse, type AuthenticatorTransport } from "@simplewebauthn/server";
import { cookies } from "next/headers";

/** Stores a challenge and ties it to this browser with a short-lived cookie. */
export async function issueChallenge(
  purpose: ChallengePurpose,
  userId: string | null,
  challenge: string,
): Promise<void> {
  const now = Date.now();
  await prisma.passkeyChallenge.deleteMany({ where: { expiresAt: { lt: new Date(now) } } });
  const row = await prisma.passkeyChallenge.create({
    data: { purpose, userId, challenge, expiresAt: new Date(now + CHALLENGE_TTL_MS) },
    select: { id: true },
  });
  const store = await cookies();
  store.set(CHALLENGE_COOKIE, row.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: CHALLENGE_TTL_MS / 1000,
  });
}

export async function challengeCookie(): Promise<string | undefined> {
  return (await cookies()).get(CHALLENGE_COOKIE)?.value;
}

export async function deleteChallenge(id: string): Promise<ChallengeRecord | null> {
  try {
    return await prisma.passkeyChallenge.delete({ where: { id } });
  } catch (error: unknown) {
    // P2025: already used or cleaned up.
    if ((error as { code?: string }).code === "P2025") return null;
    throw error;
  }
}

export function parseTransports(stored: string): AuthenticatorTransport[] {
  try {
    const value: unknown = JSON.parse(stored);
    return Array.isArray(value) ? (value as AuthenticatorTransport[]) : [];
  } catch {
    return [];
  }
}

export const passkeyLoginDeps: PasskeyLoginDeps = {
  deleteChallenge,
  async findPasskey(credentialId) {
    const row = await prisma.passkey.findUnique({
      where: { id: credentialId },
      include: { user: { select: { id: true, email: true, role: true } } },
    });
    if (!row) return null;
    return {
      id: row.id,
      publicKey: new Uint8Array(row.publicKey),
      counter: row.counter,
      transports: parseTransports(row.transports),
      user: row.user,
    };
  },
  async verify({ response, challenge, relyingParty, passkey }) {
    const result = await verifyAuthenticationResponse({
      response,
      expectedChallenge: challenge,
      expectedOrigin: relyingParty.origin,
      expectedRPID: relyingParty.rpID,
      // A passkey replaces the password, so the device must have checked who
      // is holding it: possession alone is not enough.
      requireUserVerification: true,
      credential: {
        id: passkey.id,
        publicKey: passkey.publicKey,
        counter: passkey.counter,
        transports: parseTransports(JSON.stringify(passkey.transports)),
      },
    });
    return {
      verified: result.verified,
      counter: result.authenticationInfo.newCounter,
      backedUp: result.authenticationInfo.credentialBackedUp,
    };
  },
  async recordUse(credentialId, use) {
    await prisma.passkey.update({
      where: { id: credentialId },
      data: { counter: use.counter, backedUp: use.backedUp, lastUsedAt: new Date() },
    });
  },
};
