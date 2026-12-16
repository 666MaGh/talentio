"use client";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SpinnerGapIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { signIn, signOut } from "next-auth/react";
import Link from "next/link";
import { planLink, type BillingPlan } from "@/lib/billing-plans";
import { useRouter } from "next/navigation";
import { useState } from "react";

type SignupState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "created" }
  | { status: "error"; message: string };

export default function SignupForm({ plan, leaveDemo }: { plan: BillingPlan | null; leaveDemo: boolean }) {
  const [state, setState] = useState<SignupState>({ status: "idle" });
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState({ status: "loading" });

    const formData = new FormData(e.currentTarget);
    const email = String(formData.get("email") ?? "");
    const password = String(formData.get("password") ?? "");
    const orgName = String(formData.get("orgName") ?? "");

    try {
      if (leaveDemo) await signOut({ redirect: false });
      const res = await fetch("/api/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, orgName }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setState({
          status: "error",
          message: body.error ?? "Could not create the account.",
        });
        return;
      }
    } catch {
      setState({
        status: "error",
        message: "We couldn’t confirm your registration. Check your connection and try again, or sign in if your account was created.",
      });
      return;
    }

    try {
      const result = await signIn("credentials", { email, password, redirect: false });
      if (!result?.ok || result.error) {
        setState({ status: "created" });
        return;
      }
    } catch {
      setState({ status: "created" });
      return;
    }

    router.push(plan ? planLink("/recruiter/billing", plan) : "/recruiter/add");
    router.refresh();
  }

  return (
    <div className="flex min-h-[89vh] flex-col bg-background">
      <main className="flex flex-1 items-center justify-center p-8">
        <div className="w-full max-w-sm">
          <Card>
            <CardHeader>
              <CardTitle>{state.status === "created" ? "Account created" : "Set up your trial"}</CardTitle>
              <CardDescription>
                {state.status === "created"
                  ? "Sign in with your new password to continue."
                  : "Create a private workspace to draft and preview job listings. Publishing and AI features require an active plan."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {state.status === "created" ? (
                <Button asChild className="w-full">
                  <Link href={planLink("/login", plan)}>Sign in to continue</Link>
                </Button>
              ) : (
                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="orgName">Organisation name</Label>
                    <Input
                      id="orgName"
                      name="orgName"
                      autoComplete="organization"
                      required
                      minLength={2}
                      maxLength={80}
                      placeholder="Acme AB"
                    />
                  </div>

                  <div className="flex flex-col gap-2">
                    <Label htmlFor="email">Work email</Label>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="you@company.com"
                    />
                  </div>

                  <div className="flex flex-col gap-2">
                    <Label htmlFor="password">Password</Label>
                    <Input
                      id="password"
                      name="password"
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      placeholder="At least 8 characters"
                    />
                  </div>

                  {state.status === "error" && (
                    <Alert variant="destructive">
                      <WarningCircleIcon />
                      <AlertTitle>Registration needs your attention</AlertTitle>
                      <AlertDescription>{state.message}</AlertDescription>
                    </Alert>
                  )}

                  <Button
                    type="submit"
                    disabled={state.status === "loading"}
                    className="w-full"
                  >
                    {state.status === "loading" && (
                      <SpinnerGapIcon
                        data-icon="inline-start"
                        className="animate-spin"
                      />
                    )}
                    {state.status === "loading" ? "Creating…" : "Start trial"}
                  </Button>

                  <p className="text-center text-xs text-muted-foreground">
                    Already have an account?{" "}
                    <Link
                      href={planLink("/login", plan)}
                      className="underline underline-offset-2 hover:text-foreground"
                    >
                      Sign in
                    </Link>
                  </p>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}