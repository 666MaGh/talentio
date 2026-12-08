"use client";

import { Label } from "@/components/ui/label";
import { useEffect, useState } from "react";

type Props = {
  id: string;
  /** The tenant column this field saves to. */
  field: string;
  label: string;
  note?: string;
  placeholder: string;
  initial: string;
  minHeight: string;
};

/** How long typing pauses before the field saves itself. */
const DELAY_MS = 800;

/**
 * A company-settings textarea that saves itself shortly after the last
 * keystroke, with the save state shown beside the label.
 */
export default function AutoSaveTextarea({
  id,
  field,
  label,
  note,
  placeholder,
  initial,
  minHeight,
}: Props) {
  const [value, setValue] = useState(initial);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

  function update(next: string) {
    setValue(next);
    setStatus(next === initial ? "idle" : "saving");
  }

  useEffect(() => {
    // The server already holds `initial`, so there is nothing to save until
    // the text differs from it.
    if (value === initial) return;
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch("/api/tenant", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ [field]: value }),
        });
        setStatus(res.ok ? "saved" : "error");
      } catch {
        setStatus("error");
      }
    }, DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [field, value, initial]);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={id}>
          {label}
          {note && <span className="font-normal text-muted-foreground"> ({note})</span>}
        </Label>
        {status !== "idle" && (
          <span
            aria-live="polite"
            className={
              status === "error" ? "text-xs text-destructive" : "text-xs text-muted-foreground"
            }
          >
            {status === "saving" ? "Saving…" : status === "saved" ? "Saved" : "Not saved"}
          </span>
        )}
      </div>
      <textarea
        id={id}
        className={`w-full ${minHeight} rounded-md border bg-background px-3 py-2 text-sm resize-y`}
        placeholder={placeholder}
        value={value}
        onChange={(e) => update(e.target.value)}
      />
    </div>
  );
}
