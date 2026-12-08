import { runWithDbContext } from "@/lib/db-context";
import { prisma } from "@/lib/prisma";
import { isSessionUsable, type SessionUsability } from "@/lib/session-usable";
import { isSuperAdminEmail } from "@/lib/super-admin";
import { cache } from "react";

/**
 * One query per request: the header, the layout and the page all ask the same
 * question, and React's cache() collapses them into one.
 */
const lookUpUsability = cache(
  async (
    userId: string,
    email: string | null | undefined,
  ): Promise<SessionUsability> => {
    // The session is checked before any tenant is known, so the lookup runs
    // under the user's id alone; Membership's policy accepts it.
    const user = await runWithDbContext({ userId }, () =>
      prisma.user.findUnique({
        where: { id: userId },
        select: { memberships: { select: { id: true }, take: 1 } },
      }),
    );
    return {
      userExists: user !== null,
      membershipCount: user?.memberships.length ?? 0,
      isSuperAdmin: isSuperAdminEmail(email),
    };
  },
);

/**
 * Whether a decoded token may still be treated as a session.
 *
 * A failure to reach the database is not evidence that the account is gone, so
 * it fails open: a database blip must not sign everyone out.
 */
export async function isTokenUsable(token: {
  id?: string | null;
  sub?: string | null;
  email?: string | null;
}): Promise<boolean> {
  const userId = token.id ?? token.sub;
  if (!userId) return false;
  try {
    return isSessionUsable(await lookUpUsability(userId, token.email));
  } catch {
    return true;
  }
}
