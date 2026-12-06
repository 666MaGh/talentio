"use client";

import { Button } from "@/components/ui/button";
import { SpinnerGapIcon } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Lets the Applicant ask for a review by a person instead of an AI assessment.
 * The status token is the Applicant's authorisation; no session is required.
 */
export default function ReviewWithoutAiButton({ token }: { token: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function requestReview() {
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/status/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error ?? "Request failed");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        variant="outline"
       
        onClick={requestReview}
        disabled={pending}
        className="w-full"
      >
        {pending && (
          <SpinnerGapIcon
            data-icon="inline-start"
            className="animate-spin"
          />
        )}
        {pending ? "Requesting…" : "Ask for a review by a person"}
      </Button>
      <p className="text-xs leading-relaxed text-muted-foreground">
        This hides the AI score for your application. A recruiter reads it
        without an automated assessment.
      </p>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}