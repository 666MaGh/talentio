"use client";

import { Button } from "@/components/ui/button";
import { ArrowRightIcon, SpinnerGapIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { toast } from "sonner";

export default function StartDemoButton({ destination, label }: { destination: string; label: string }) {
  const [starting, setStarting] = useState(false);

  async function start() {
    setStarting(true);
    try {
      const response = await fetch("/demo/login", { method: "POST" });
      if (!response.ok) throw new Error("Could not start the demo");
      window.location.assign(destination);
    } catch {
      setStarting(false);
      toast.error("Could not start the demo. Please try again.");
    }
  }

  return (
    <Button className="w-full" onClick={start} disabled={starting}>
      {starting ? (
        <SpinnerGapIcon className="animate-spin" data-icon="inline-start" />
      ) : (
        <ArrowRightIcon data-icon="inline-start" />
      )}
      {starting ? "Starting…" : label}
    </Button>
  );
}
