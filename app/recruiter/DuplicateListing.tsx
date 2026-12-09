"use client";

import { Button } from "@/components/ui/button";
import { CopySimpleIcon } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

/**
 * Duplicates a listing into a new unpublished draft — the two-sheets icon,
 * while copying the public link uses the chain-link icon.
 */
export default function DuplicateListing({
  id,
  title,
  withLabel = false,
}: {
  id: string;
  title: string;
  withLabel?: boolean;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [refreshing, startTransition] = useTransition();

  async function duplicate() {
    setSaving(true);
    try {
      const response = await fetch(`/api/job-listings/${id}/duplicate`, {
        method: "POST",
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error || "Please try again.");
      }
      const copy = (await response.json()) as { title?: string };
      toast.success(`Duplicated as “${copy.title ?? title}” (unpublished draft)`);
      startTransition(() => router.refresh());
    } catch (error) {
      toast.error("Could not duplicate listing", {
        description: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setSaving(false);
    }
  }

  if (!withLabel) {
    return (
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="Duplicate listing"
        title="Duplicate listing"
        onClick={duplicate}
        disabled={saving || refreshing}
      >
        <CopySimpleIcon />
      </Button>
    );
  }

  return (
    <Button
      type="button"
      variant="outline"
      onClick={duplicate}
      disabled={saving || refreshing}
    >
      <CopySimpleIcon data-icon="inline-start" />
      {saving || refreshing ? "Duplicating…" : "Duplicate"}
    </Button>
  );
}
