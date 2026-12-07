import SignOutButton from "@/app/recruiter/SignOutButton";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { auth } from "@/lib/auth";
import { DEMO_EMAIL, isDemoAccountEmail } from "@/lib/demo-account";
import { getActiveTenant } from "@/lib/tenant";
import Link from "next/link";
import StartDemoButton from "./StartDemoButton";

export const metadata = {
  title: "Demo",
};

/**
 * The way into the demo: there is no separate demo application, only this door
 * into the real one, where the demo session may read everything and save
 * nothing.
 */
export default async function DemoPage() {
  const session = await auth();
  const signedInAsDemo = isDemoAccountEmail(session?.user?.email);
  const active = signedInAsDemo ? await getActiveTenant() : null;

  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <div className="flex w-full max-w-md flex-col gap-4">
        <Card>
          <CardHeader>
            <CardTitle>See it with real data</CardTitle>
            <CardDescription>
              You get a real account in a demo organisation, with listings,
              applicants, scores and mail already in it. Walk the whole flow —
              nothing you do is saved.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {signedInAsDemo ? (
              <>
                <p className="text-sm text-muted-foreground">
                  You are already signed in as{" "}
                  <span className="text-foreground">{DEMO_EMAIL}</span>.
                </p>
                <Button asChild className="w-full">
                  <Link href={active ? "/recruiter" : "/login"}>
                    Continue to the demo
                  </Link>
                </Button>
                <SignOutButton />
              </>
            ) : (
              <>
                <StartDemoButton />
                <p className="text-sm text-muted-foreground">
                  The demo stays read-only, and it never sends mail. Want your
                  own?{" "}
                  <Link href="/signup" className="text-foreground underline">
                    Create an account
                  </Link>
                  .
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
