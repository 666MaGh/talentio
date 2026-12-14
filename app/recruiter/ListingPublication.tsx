"use client";

import { Button } from "@/components/ui/button";
import Link from "next/link";
import { LockIcon } from "@phosphor-icons/react";
import type { PublicationAccess } from "./publication-access";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

export default function ListingPublication({ id, published, access }: {
  id: string;
  published: boolean;
  access: PublicationAccess;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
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

  if (access === "demo") {
    return <Button variant="secondary" disabled title="Publishing is unavailable in the shared demo.">{action}</Button>;
  }

  if (access !== "enabled" && !published) {
    return (
      <>
        <Button
          type="button"
          variant="secondary"
          className="bg-muted text-muted-foreground"
          aria-haspopup="dialog"
          aria-label="Publish — paid plan required"
          onClick={() => dialog.current?.showModal()}
        >
          <LockIcon aria-hidden="true" data-icon="inline-start" />
          Publish
        </Button>
        <dialog
          ref={dialog}
          aria-labelledby={titleId}
          aria-describedby={descriptionId}
          className="box fixed inset-0 m-auto max-h-[85vh] w-[min(26rem,calc(100%-2rem))] overflow-y-auto overscroll-contain border border-border bg-background p-4 text-foreground backdrop:bg-black/50 backdrop:overscroll-contain"
        >
          <h1 id={titleId} className="text-xl font-semibold">Publish with a paid plan</h1>
          <p id={descriptionId} className="mt-2 text-sm text-muted-foreground">
            {access === "choose-plan"
              ? "Upgrade your workspace to publish this listing. Your draft stays private until you choose Publish again."
              : "Ask an administrator to upgrade this workspace. You can keep editing and previewing your draft."}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
            <form method="dialog"><Button variant="outline" type="submit">Close</Button></form>
            {access === "choose-plan" && (
              <Button asChild>
                <Link href={`/recruiter/billing?jobId=${encodeURIComponent(id)}`}>View plans</Link>
              </Button>
            )}
          </div>
        </dialog>
      </>
    );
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
