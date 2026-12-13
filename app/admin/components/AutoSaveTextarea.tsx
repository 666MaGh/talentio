"use client";

import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useEffect, useRef, useState } from "react";

type Props = {
  id: string;
  field: string;
  label: string;
  note?: string;
  placeholder: string;
  initial: string;
  minHeight: string;
};

const DELAY_MS = 800;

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

  const confirmed = useRef<string | null>(initial);
  const pending = useRef(Promise.resolve());
  const edited = useRef(false);

  function update(next: string) {
    edited.current = true;
    setValue(next);
    setStatus("saving");
  }

  useEffect(() => {
    if (!edited.current) return;
    let current = true;
    const timer = window.setTimeout(() => {
      pending.current = pending.current.then(async () => {
        if (!current) return;
        try {
          if (value !== confirmed.current) {
            const res = await fetch("/api/tenant", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ [field]: value }),
            });
            if (!res.ok) throw new Error("Save failed");
            confirmed.current = value;
          }
          if (current) setStatus("saved");
        } catch {
          confirmed.current = null;
          if (current) setStatus("error");
        }
      });
    }, DELAY_MS);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [field, value]);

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
      <Textarea
        id={id}
        className={`${minHeight} resize-y`}
        placeholder={placeholder}
        value={value}
        onChange={(e) => update(e.target.value)}
      />
    </div>
  );
}
