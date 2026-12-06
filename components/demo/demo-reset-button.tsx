"use client";

import { useDemoStore } from "@/components/demo/demo-store";
import { Button } from "@/components/ui/button";
import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react";
import { toast } from "sonner";

/** Throws away everything the visitor changed and restores the seeded demo. */
export default function DemoResetButton() {
  const { reset, hasChanges, hydrated } = useDemoStore();
  return (
    <Button
      variant="outline"
      disabled={!hydrated || !hasChanges}
      onClick={() => {
        reset();
        toast.success("Demo reset to its original data.");
      }}
    >
      <ArrowCounterClockwiseIcon data-icon="inline-start" />
      <span className="hidden sm:inline">Reset demo</span>
      <span className="sm:hidden">Reset</span>
    </Button>
  );
}
