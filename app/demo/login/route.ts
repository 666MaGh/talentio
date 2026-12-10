import { signIn } from "@/lib/auth";
import { DEMO_EMAIL, DEMO_PASSWORD } from "@/lib/demo-account";
import { NextRequest, NextResponse } from "next/server";

/**
 * Signs the visitor in as the demo account, then lands them in the real app.
 *
 * A POST, not a link, because signing someone in is a change of state — a link
 * would sign a visitor in from a prefetch they never asked for. The password
 * stays here on the server, so it is never part of the browser bundle.
 *
 * `redirect: false` matters: signIn otherwise throws a redirect, and a thrown
 * 307 keeps the POST method — the browser's fetch would follow it straight
 * into the demo write block (middleware refuses demo POSTs outside /demo/login)
 * and the visitor would see a 403 despite being signed in. With it, signIn
 * still sets the session cookie (cookies() mutation) and returns the target
 * URL; the button navigates itself, as a plain GET.
 */
export async function POST(req: NextRequest) {
  const redirectUrl = await signIn("credentials", {
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
    redirectTo: new URL("/recruiter", req.url).toString(),
    redirect: false,
  });

  // A failed credentials sign-in still resolves — to a redirect at Auth.js's
  // error page. The demo credentials are static, so this only happens if the
  // demo account itself is gone; surface that instead of a green light.
  if (typeof redirectUrl === "string" && redirectUrl.includes("error=")) {
    return NextResponse.json(
      { error: "The demo account is not available right now." },
      { status: 502 },
    );
  }

  return NextResponse.json({ ok: true }, { status: 200 });
}
