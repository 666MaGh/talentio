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
import { FingerprintIcon, SpinnerGapIcon, WarningCircleIcon } from "@phosphor-icons/react";
import {
    browserSupportsWebAuthnAutofill,
    startAuthentication,
    WebAuthnAbortService,
} from "@simplewebauthn/browser";
import { usePasskeySupport } from "@/lib/use-passkey-support";
import { planLink, type BillingPlan } from "@/lib/billing-plans";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

type LoginState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string };

export default function LoginForm({ plan }: { plan: BillingPlan | null }) {
  const destination = planLink(plan ? "/recruiter/billing" : "/recruiter", plan);
  const [state, setState] = useState<LoginState>({ status: "idle" });
  const passkeys = usePasskeySupport(false);
  const router = useRouter();

  /**
   * One passkey sign-in. With `autofill` the browser waits quietly and offers
   * passkeys in the email field; without it the passkey dialog opens at once.
   */
  const signInWithPasskey = useCallback(
    async (autofill: boolean, cancelled: () => boolean = () => false): Promise<void> => {
      try {
        const response = await fetch("/api/passkeys/login/options", { method: "POST" });
        const options = await response.json();
        if (!response.ok) throw new Error(options.error);
        if (cancelled()) return;

        const assertion = await startAuthentication({ optionsJSON: options, useBrowserAutofill: autofill });
        setState({ status: "loading" });
        const result = await signIn("passkey", { response: JSON.stringify(assertion), redirect: false });
        if (!result || result.error) {
          setState({
            status: "error",
            message:
              result?.status === 429
                ? "Too many login attempts. Please wait a few minutes and try again."
                : "That passkey could not be used. Try again or sign in with your password.",
          });
          return;
        }
        router.push(destination);
        router.refresh();
      } catch (error) {
        // Closed or replaced by another passkey request: not a failure.
        const name = error instanceof Error ? error.name : "";
        if (autofill || name === "NotAllowedError" || name === "AbortError") {
          return;
        }
        setState({ status: "error", message: "Could not use a passkey right now. Sign in with your password." });
      }
    },
    [router, destination],
  );

  useEffect(() => {
    let gone = false;
    if (!passkeys) return;
    void browserSupportsWebAuthnAutofill().then((available) => {
      if (available && !gone) void signInWithPasskey(true, () => gone);
    });
    return () => {
      gone = true;
      WebAuthnAbortService.cancelCeremony();
    };
  }, [passkeys, signInWithPasskey]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState({ status: "loading" });

    const formData = new FormData(e.currentTarget);
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;

    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (!result) {
        setState({
          status: "error",
          message: "Login failed. Please try again in a few minutes.",
        });
        return;
      }

      if (result.status === 429) {
        setState({
          status: "error",
          message: "Too many login attempts. Please wait a few minutes and try again.",
        });
        return;
      }

      if (result.error) {
        setState({ status: "error", message: "Invalid email or password." });
        return;
      }

      router.push(destination);
      router.refresh();
    } catch {
      // signIn throws when the server answers with something other than JSON:
      // the rate-limit response, or a network failure. Without this the form
      // would stay on "Signing in…" forever.
      setState({
        status: "error",
        message: "Could not sign in right now. Please wait a few minutes and try again.",
      });
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Log in</CardTitle>
        <CardDescription>
          Log in to manage your company&apos;s jobs and applications.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="username webauthn"
              required
              placeholder="insert email here"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              placeholder="insert password here"
            />
          </div>

          {state.status === "error" && (
            <Alert variant="destructive">
              <WarningCircleIcon />
              <AlertTitle>Login failed</AlertTitle>
              <AlertDescription>{state.message}</AlertDescription>
            </Alert>
          )}

          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={state.status === "loading"}>
              {state.status === "loading" && (
                <SpinnerGapIcon
                  data-icon="inline-start"
                  className="animate-spin"
                />
              )}
              {state.status === "loading" ? "Signing in…" : "Sign in"}
            </Button>
            {passkeys && (
              <Button
                type="button"
                variant="outline"
                disabled={state.status === "loading"}
                onClick={() => void signInWithPasskey(false)}
              >
                <FingerprintIcon data-icon="inline-start" />
                Sign in with passkey
              </Button>
            )}
          </div>

          <p className="text-center text-xs text-muted-foreground">
            No account yet?{" "}
            <Link
              href={planLink("/signup", plan)}
              className="underline underline-offset-2 hover:text-foreground"
            >
              Create one
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
