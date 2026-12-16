"use client";

import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";

export default function PaymentPending() {
  const router = useRouter();
  const [refreshing, startTransition] = useTransition();
  useEffect(() => {
    const timers = [2000, 5000, 10000, 20000].map((delay) =>
      window.setTimeout(() => router.refresh(), delay),
    );
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [router]);

  return (
    <div className="flex flex-wrap items-center gap-3">
      <p role="status">Waiting for payment confirmation from Stripe.</p>
      <Button variant="outline" disabled={refreshing} onClick={() => startTransition(() => router.refresh())}>
        {refreshing ? "Checking…" : "Check payment status"}
      </Button>
    </div>
  );
}
