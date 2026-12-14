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
import { redirect } from "next/navigation";
import StartDemoButton from "./StartDemoButton";

export const metadata = {
  title: "Demo",
};

export default async function DemoPage({ searchParams }: {
  searchParams: Promise<{ view?: string }>;
}) {
  const showCandidate = (await searchParams).view === "candidate";
  const destination = showCandidate ? "/recruiter/applications/demo-cand-anna" : "/recruiter";
  const session = await auth();
  const signedInAsDemo = isDemoAccountEmail(session?.user?.email);
  const active = signedInAsDemo ? await getActiveTenant() : null;

  if (showCandidate && active) redirect(destination);

  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <div className="flex w-full max-w-md flex-col gap-4">
        <Link href="/" className="self-start text-sm font-medium underline underline-offset-4">Back to Talentio</Link>
        <Card>
          <CardHeader>
            <CardTitle>{showCandidate ? "Explore Anna’s application" : "See it with real data"}</CardTitle>
            <CardDescription>
              {showCandidate
                ? "Open the read-only demo to see how Anna’s CV matches the Senior Frontend Developer requirements."
                : "Explore a demo organisation with listings, applicants, scores and mail already in it."}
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
                {session?.user && (
                  <p className="text-sm text-muted-foreground">
                    Starting the demo will switch you from your current account to the demo account.
                  </p>
                )}
                <StartDemoButton destination={destination} label={showCandidate ? "Open candidate in demo" : "Start the demo"} />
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
