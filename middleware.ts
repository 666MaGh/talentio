import {
  DEMO_READ_ONLY_MESSAGE,
  demoRefusesWrite,
} from "@/lib/demo-account";
import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";

/**
 * The demo session reads everything and changes nothing.
 *
 * The demo account signs into the real application, so a button that saves
 * would really save. This is where that stops: a write is refused before it
 * reaches a route handler, which covers routes added later as well as today's.
 *
 * The demo flag rides in the session token that Auth.js signed (lib/auth.ts),
 * so a visitor cannot clear it, and reading it needs no database — which is
 * what lets this run in middleware.
 *
 * The refusal is JSON so the interface can say why instead of looking broken.
 */
export async function middleware(req: NextRequest) {
  // TLS ends at Caddy, so this request arrives over http while the browser
  // used https. Auth.js names secure cookies with a __Secure- prefix and
  // getToken looks for exactly one variant: guessing from the internal
  // protocol can miss the token, and a missed token here silently disables
  // the demo write block below. Try the variant the forwarded protocol
  // suggests, then the other one.
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const isHttps = (proto ?? req.nextUrl.protocol.replace(/:$/, "")) === "https";
  const token =
    (await getToken({
      req,
      secret: process.env.AUTH_SECRET,
      secureCookie: isHttps,
    })) ??
    (await getToken({
      req,
      secret: process.env.AUTH_SECRET,
      secureCookie: !isHttps,
    }));

  const refused = demoRefusesWrite({
    demo: token?.demo === true,
    method: req.method,
    pathname: req.nextUrl.pathname,
  });
  if (!refused) return NextResponse.next();

  return NextResponse.json(
    { error: DEMO_READ_ONLY_MESSAGE },
    { status: 403 },
  );
}

export const config = {
  // Everything except static files and the image routes: those are never a
  // write, and running on them only costs time.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png).*)",
  ],
};
