import SignOutButton from "@/app/recruiter/SignOutButton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { parseBillingPlan, planLink } from "@/lib/billing-plans";
import { auth } from "@/lib/auth";
import { getActiveTenant } from "@/lib/tenant";
import { WarningCircleIcon } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import LoginForm from "./LoginForm";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string; plan?: string }>;
}) {
  // The session is read on the server so the page never shows the form to
  // someone who is already signed in, not even for a frame.
  const session = await auth();
  const query = await searchParams;
  const { reason } = query;
  const plan = parseBillingPlan(query.plan);
  const email = session?.user?.email;

  // A session without an organisation is a platform admin, who has nowhere to
  // go but the platform itself.
  const active = email ? await getActiveTenant() : null;

  return (
    <div className="flex min-h-[89vh] flex-col bg-background">
      <main className="flex flex-1 items-center justify-center p-8">
        <div className="flex w-full max-w-sm flex-col gap-4">
          {reason === "stale" && !email && (
            <Alert>
              <WarningCircleIcon />
              <AlertTitle>Your session ended</AlertTitle>
              <AlertDescription>
                Your account is no longer available. Sign in again to continue.
              </AlertDescription>
            </Alert>
          )}

          {email ? (
            <Card>
              <CardHeader>
                <CardTitle>You are signed in</CardTitle>
                <CardDescription>
                  Signed in as{" "}
                  <span className="text-foreground">{email}</span>.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-2">
                <Button asChild className="w-full">
                  <Link href={active ? planLink(plan ? "/recruiter/billing" : "/recruiter", plan) : "/admin/platform"}>
                    {active
                      ? "Continue to your organisation"
                      : "Open the platform"}
                  </Link>
                </Button>
                <SignOutButton />
              </CardContent>
            </Card>
          ) : (
            <LoginForm plan={plan} />
          )}
        </div>
      </main>
    </div>
  );
}
