"use client";

import { Button } from "@/components/ui/button";
import { useState } from "react";

export function AcceptInvite({
  token,
  orgName,
  role,
}: {
  token: string;
  orgName: string;
  role: string;
}) {
  const [state, setState] = useState<"idle" | "working" | "joined" | "error">("idle");
  const [error, setError] = useState("");

  async function accept() {
    setState("working");
    const res = await fetch("/api/invite/accept", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    if (res.ok) {
      setState("joined");
      return;
    }
    const data = await res.json().catch(() => null);
    setError(data?.error ?? "The invitation could not be accepted.");
    setState("error");
  }

  return (
    <div className="flex min-h-[89vh] items-center justify-center p-4">
      <div className="w-full max-w-sm text-center">
        {state === "joined" ? (
          <>
            <h1 className="text-xl font-semibold">Welcome to {orgName}</h1>
            <p className="mt-2 text-sm text-muted-foreground">Your membership is active.</p>
            <a
              href="/dashboard"
              className="mt-4 inline-block text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              Go to the dashboard
            </a>
          </>
        ) : (
          <>
            <h1 className="text-xl font-semibold">Join {orgName}</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              You are invited as {role === "ADMIN" ? "an administrator" : "a recruiter"}.
            </p>
            {state === "error" && <p className="mt-2 text-sm text-destructive">{error}</p>}
            <Button className="mt-4" onClick={accept} disabled={state === "working"}>
              Accept the invitation
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
