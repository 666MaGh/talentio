/**
 * What "signed in" means.
 *
 * Auth.js keeps a session alive for as long as the cookie's signature is valid,
 * even after the account behind it is gone. That is not a Session: a Session
 * needs an account that still exists and at least one Organisation to work in.
 * A Platform admin is the exception — they run the platform itself and may
 * belong to no Organisation.
 *
 * Pure on purpose: the database lookup lives in lib/session-check.ts so this
 * rule can be tested without React or Prisma.
 */
export interface SessionUsability {
  userExists: boolean;
  membershipCount: number;
  isSuperAdmin: boolean;
}

export function isSessionUsable(input: SessionUsability): boolean {
  if (!input.userExists) return false;
  return input.isSuperAdmin || input.membershipCount > 0;
}
