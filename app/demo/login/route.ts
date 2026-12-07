import { signIn } from "@/lib/auth";
import { DEMO_EMAIL, DEMO_PASSWORD } from "@/lib/demo-account";
import { NextRequest } from "next/server";

/**
 * Signs the visitor in as the demo account, then lands them in the real app.
 *
 * A POST, not a link, because signing someone in is a change of state — a link
 * would sign a visitor in from a prefetch they never asked for. The password
 * stays here on the server, so it is never part of the browser bundle.
 */
export async function POST(req: NextRequest) {
  await signIn("credentials", {
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
    redirectTo: new URL("/recruiter", req.url).toString(),
  });
}
