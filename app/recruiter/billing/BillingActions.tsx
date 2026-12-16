"use client";

import { Button } from "@/components/ui/button";
import { BILLING_PLANS, type BillingPlan } from "@/lib/billing-plans";
import { useState } from "react";

type Props = {
  tenantId: string;
  jobId?: string;
  showPlans: boolean;
  canOpenPortal: boolean;
  initialPlan: BillingPlan | null;
};

const price = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export default function BillingActions({ tenantId, jobId, showPlans, canOpenPortal, initialPlan }: Props) {
  const [plan, setPlan] = useState(initialPlan ?? "monthly");
  const [opening, setOpening] = useState<"checkout" | "portal" | null>(null);
  const [error, setError] = useState("");

  async function openBilling(action: "checkout" | "portal") {
    if (opening) return;
    setOpening(action);
    setError("");
    try {
      const response = await fetch(`/api/billing/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action === "checkout" ? { tenantId, plan, jobId } : { tenantId }),
      });
      const result = await response.json();
      if (!response.ok || !result.url) {
        setError(result.error ?? "Billing is temporarily unavailable. Please try again.");
        setOpening(null);
        return;
      }
      window.location.assign(result.url);
    } catch {
      setError("Could not open billing. Check your connection and try again.");
      setOpening(null);
    }
  }

  return (
    <div className="flex flex-col items-start gap-4">
      {showPlans && (
        <form className="flex w-full flex-col items-start gap-4" onSubmit={(event) => {
          event.preventDefault();
          void openBilling("checkout");
        }}>
          <fieldset disabled={opening !== null} className="w-full">
            <legend className="mb-3 text-lg font-semibold">Choose a plan</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {(["monthly", "annual"] as const).map((option) => (
                <label key={option} className="box flex cursor-pointer items-start gap-3 border border-border bg-card p-4 has-[:checked]:border-primary focus-within:ring-2 focus-within:ring-ring">
                  <input
                    type="radio"
                    name="plan"
                    value={option}
                    checked={plan === option}
                    onChange={() => setPlan(option)}
                    className="mt-1 accent-primary"
                  />
                  <span className="grid gap-1">
                    <span className="text-sm font-semibold">{option === "annual" ? "Annual" : "Monthly"}</span>
                    <span className="text-xl font-bold">{price.format(BILLING_PLANS[option].amount / 100)} <span className="text-sm font-normal">/ {BILLING_PLANS[option].interval}</span></span>
                    <span className="text-sm text-muted-foreground">{option === "annual" ? "Pay the full year today. Renews yearly." : "Pay for the first month today. Renews monthly."}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <p className="text-sm text-muted-foreground">Prices are in USD, excluding applicable tax.</p>
          <Button type="submit" disabled={opening !== null}>{opening === "checkout" ? "Opening checkout…" : "Continue to checkout"}</Button>
        </form>
      )}
      {canOpenPortal && (
        <div className="flex flex-col items-start gap-2">
          <h2 className="text-lg font-semibold">Invoices and payment details</h2>
          <p className="text-sm text-muted-foreground">View invoices, update your payment method and manage your subscription in Stripe.</p>
          <Button type="button" variant="outline" disabled={opening !== null} onClick={() => openBilling("portal")}>
            {opening === "portal" ? "Opening portal…" : "Manage billing"}
          </Button>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
