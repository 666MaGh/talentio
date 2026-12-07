"use client";

import { Button } from "@/components/ui/button";
import { ArrowRightIcon, SpinnerGapIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { toast } from "sonner";

/**
 * Signs in as the demo account through the server, then reloads the app.
 *
 * The credential never reaches this component: the button only asks the server
 * to start the demo, and the cookie that comes back is what signs the visitor
 * in. A full navigation afterwards, so the new session is used from the first
 * request rather than the one after.
 */
export default function StartDemoButton() {
  const [starting, setStarting] = useState(false);

  async function start() {
    setStarting(true);
    try {
      const response = await fetch("/demo/login", { method: "POST" });
      if (!response.ok) throw new Error("Could not start the demo");
      window.location.assign("/recruiter");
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
      {starting ? "Starting…" : "Start the demo"}
    </Button>
  );
}
