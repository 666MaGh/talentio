"use client";

import { useState } from "react";
import { toast } from "sonner";

/**
 * Each recruiter chooses whether an applicant's reply is also mailed to them.
 * The reply is always on the application and in the to-do list either way.
 */
export default function ReplyNotifyToggle({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);

  async function change(next: boolean) {
    setOn(next);
    setBusy(true);
    try {
      const response = await fetch("/api/recruiter/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notifyOnReply: next }),
      });
      if (!response.ok) throw new Error("Request failed");
      toast.success(next ? "You will get a mail copy of replies." : "No mail copies of replies.");
    } catch {
      setOn(!next);
      toast.error("Could not save. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <label className="flex w-fit cursor-pointer items-center gap-2 text-base">
      <input
        type="checkbox"
        className="size-4 accent-primary"
        checked={on}
        disabled={busy}
        onChange={(event) => change(event.target.checked)}
      />
      Email me a copy when an applicant replies
    </label>
  );
}
