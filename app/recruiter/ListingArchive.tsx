"use client";

import { Button } from "@/components/ui/button";
import { ArchiveIcon, ArrowCounterClockwiseIcon } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

/**
 * Archives a listing, or brings it back. Archiving also unpublishes: an
 * archived listing is closed to applicants and kept out of the default list,
 * but its applications stay.
 */
export default function ListingArchive({
  id,
  archived,
}: {
  id: string;
  archived: boolean;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [refreshing, startTransition] = useTransition();
  const action = archived ? "Unarchive" : "Archive";

  async function changeArchive() {
    setSaving(true);
    try {
      const response = await fetch(`/api/job-listings/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archived: !archived }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error || "Please try again.");
      }
      toast.success(archived ? "Listing restored" : "Listing archived");
      startTransition(() => router.refresh());
    } catch (error) {
      toast.error(`Could not ${action.toLowerCase()} listing`, {
        description: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      onClick={changeArchive}
      disabled={saving || refreshing}
    >
      {archived ? (
        <ArrowCounterClockwiseIcon data-icon="inline-start" />
      ) : (
        <ArchiveIcon data-icon="inline-start" />
      )}
      {saving || refreshing ? "Updating…" : action}
    </Button>
  );
}