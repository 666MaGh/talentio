"use client";

import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

export default function ListingPublication({ id, published }: { id: string; published: boolean }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [refreshing, startTransition] = useTransition();
  const action = published ? "Unpublish" : "Publish";

  async function changePublication() {
    setSaving(true);
    try {
      const response = await fetch(`/api/job-listings/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !published }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error || "Please try again.");
      }
      toast.success(published ? "Listing unpublished" : "Listing published");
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
      variant={published ? "outline" : "default"}
      onClick={changePublication}
      disabled={saving || refreshing}
    >
      {saving || refreshing ? "Updating…" : action}
    </Button>
  );
}
