import type { RelyingParty } from "@/lib/relying-party";
import type { AuthenticationResponseJSON } from "@simplewebauthn/server";

/**
 * The rules for passkeys, free of the database and the crypto so they can be
 * tested on their own. lib/passkeys.server.ts plugs the real ones in.
 */

export const CHALLENGE_TTL_MS = 5 * 60 * 1000;
export const CHALLENGE_COOKIE = "talentio_passkey_challenge";

export type ChallengePurpose = "register" | "login";

export interface ChallengeRecord {
  challenge: string;
  purpose: string;
  userId: string | null;
  expiresAt: Date;
}

export interface StoredPasskey {
  id: string;
  publicKey: Uint8Array<ArrayBuffer>;
  counter: number;
  transports: string[];
  user: { id: string; email: string; role: string };
}

export interface PasskeyUse {
  counter: number;
  backedUp: boolean;
}

export interface PasskeyLoginDeps {
  /** Removes the challenge and returns it, so it can only be used once. */
  deleteChallenge: (id: string) => Promise<ChallengeRecord | null>;
  findPasskey: (credentialId: string) => Promise<StoredPasskey | null>;
  verify: (input: {
    response: AuthenticationResponseJSON;
    challenge: string;
    relyingParty: RelyingParty;
    passkey: StoredPasskey;
  }) => Promise<PasskeyUse & { verified: boolean }>;
  recordUse: (credentialId: string, use: PasskeyUse) => Promise<void>;
}

/** The challenge behind `id`, or null when it is gone, expired or not for this. */
export async function takeChallenge(
  deleteChallenge: PasskeyLoginDeps["deleteChallenge"],
  id: string | undefined,
  purpose: ChallengePurpose,
  userId: string | null,
  now: Date = new Date(),
): Promise<string | null> {
  if (!id) return null;
  const record = await deleteChallenge(id);
  if (!record) return null;
  if (record.purpose !== purpose || record.userId !== userId) return null;
  if (record.expiresAt.getTime() <= now.getTime()) return null;
  return record.challenge;
}

/** Only the id is checked here; the verifier rejects anything else malformed. */
function parseAssertion(raw: string): AuthenticationResponseJSON | null {
  try {
    const value: unknown = JSON.parse(raw);
    const id = (value as { id?: unknown } | null)?.id;
    return typeof id === "string" && id ? (value as AuthenticationResponseJSON) : null;
  } catch {
    return null;
  }
}

/** The account a passkey sign-in belongs to, or null. */
export async function verifyPasskeyLogin(
  deps: PasskeyLoginDeps,
  input: { response: string; challengeId: string | undefined },
  relyingParty: RelyingParty,
  now: Date = new Date(),
): Promise<StoredPasskey["user"] | null> {
  const response = parseAssertion(input.response);
  if (!response) return null;

  const challenge = await takeChallenge(deps.deleteChallenge, input.challengeId, "login", null, now);
  if (!challenge) return null;

  const passkey = await deps.findPasskey(response.id);
  if (!passkey) return null;

  let result: PasskeyUse & { verified: boolean };
  try {
    result = await deps.verify({ response, challenge, relyingParty, passkey });
  } catch {
    return null;
  }
  if (!result.verified) return null;

  await deps.recordUse(passkey.id, { counter: result.counter, backedUp: result.backedUp });
  return passkey.user;
}
