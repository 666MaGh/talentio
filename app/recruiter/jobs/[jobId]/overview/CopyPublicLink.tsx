"use client";

import { Button } from "@/components/ui/button";
import { LinkSimpleIcon } from "@phosphor-icons/react";
import { toast } from "sonner";

/** Copies the address applicants use; `path` is relative to this site. */
export default function CopyPublicLink({ path }: { path: string }): React.ReactElement {
  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${path}`);
      toast("Link copied to clipboard");
    } catch {
      toast.error("The link could not be copied");
    }
  }

  return (
    <Button type="button" variant="outline" onClick={() => void copy()}>
      <LinkSimpleIcon data-icon="inline-start" />
      Copy public link
    </Button>
  );
}
