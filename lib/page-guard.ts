import { auth } from "@/lib/auth";
import { isSuperAdminEmail } from "@/lib/super-admin";
import { getActiveTenant, type ActiveTenant } from "@/lib/tenant";
import type { Session } from "next-auth";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const SESSION_COOKIES = [
  "authjs.session-token",
  "__Secure-authjs.session-token",
];

/** A session whose user is known to exist, so `user.id` needs no assertion. */
export type SignedInSession = Session & {
  user: NonNullable<Session["user"]> & { id: string };
};

function isSignedIn(session: Session | null): session is SignedInSession {
  return !!session?.user?.id;
}

/**
 * True when the browser still holds a session cookie that Auth.js rejected.
 * Used to tell "your session ended" apart from "you were never here" without
 * writing anything during render.
 */
export async function hasStaleSessionCookie(): Promise<boolean> {
  const store = await cookies();
  return SESSION_COOKIES.some(
    (name) =>
      store.has(name) || store.has(`${name}.0`) || store.has(`${name}.1`),
  );
}

/** The session for an app page, or a redirect to the sign-in page. */
export async function requirePageSession(): Promise<SignedInSession> {
  const session = await auth();
  if (!isSignedIn(session)) redirect("/login");
  return session;
}

/** The session and its active organisation, or a redirect to the sign-in page. */
export async function requirePageTenant(): Promise<{
  session: SignedInSession;
  active: ActiveTenant;
}> {
  const session = await auth();
  if (!isSignedIn(session)) redirect("/login");
  const active = await getActiveTenant();
  if (!active) {
    // A platform admin with no organisation is signed in: send them to the
    // platform, not back to a login page that says they already are.
    redirect(isSuperAdminEmail(session.user.email) ? "/admin/platform" : "/login");
  }
  return { session, active };
}
