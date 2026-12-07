/**
 * The public demo account: a real member of the demo organisation, so a visitor
 * walks the real application rather than a mock.
 *
 * It is an ADMIN, which is what makes the whole flow visible. It cannot change
 * anything: every write from a demo session is refused in middleware.ts, and
 * the work that reaches outside — mail, scoring — is refused for the demo
 * organisation wherever it starts (lib/email.ts, lib/ai.ts, lib/queue.ts).
 *
 * The password is published on purpose: it is how a visitor gets in, and the
 * account reaches only the seeded demo organisation.
 *
 * Pure, so the rule is testable without Next.js or Prisma.
 */

export const DEMO_EMAIL = process.env.DEMO_EMAIL ?? "demo@talentio.cloud";

/** Public on purpose. Override with DEMO_PASSWORD to rotate it. */
export const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? "nordlys-demo";

export const DEMO_READ_ONLY_MESSAGE =
  "This is the demo. Nothing is saved here — changes are turned off.";

/**
 * Writes a demo session may still make: signing in and out, so a visitor is
 * never trapped in the demo. `/demo/login` is the way in again; `/api/auth/`
 * covers the sign-out route and its siblings.
 */
const ALLOWED_WRITE_PATHS = new Set(["/demo/login"]);
const ALLOWED_WRITE_PREFIXES = ["/api/auth/"];

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Thrown when work for the demo organisation is refused: an evaluation that
 * would cost money, or an application that arrived on its public board. The
 * callers treat it as "nothing to do", not as a failure to retry.
 */
export class DemoReadOnlyError extends Error {
  constructor(message = DEMO_READ_ONLY_MESSAGE) {
    super(message);
    this.name = "DemoReadOnlyError";
  }
}

export function isDemoAccountEmail(email: string | null | undefined): boolean {
  return !!email && email.toLowerCase() === DEMO_EMAIL.toLowerCase();
}

/**
 * True when this request must be refused because the demo session made it.
 *
 * A read is always allowed: the whole point of the demo is to see everything.
 * Signing out stays allowed too, so a visitor is never trapped in it.
 */
export function demoRefusesWrite(input: {
  demo: boolean;
  method: string;
  pathname: string;
}): boolean {
  if (!input.demo) return false;
  if (SAFE_METHODS.has(input.method.toUpperCase())) return false;
  if (ALLOWED_WRITE_PATHS.has(input.pathname)) return false;
  return !ALLOWED_WRITE_PREFIXES.some((prefix) =>
    input.pathname.startsWith(prefix),
  );
}
