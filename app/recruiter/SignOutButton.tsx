"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SignOutIcon } from "@phosphor-icons/react";
import { signOut } from "next-auth/react";

export default function SignOutButton({ className }: { className?: string }) {
  return (
    <Button
      variant="ghost"
      className={cn(className)}
      onClick={() => signOut({ callbackUrl: "/" })}
    >
      <SignOutIcon data-icon="inline-start" />
      Sign out
    </Button>
  );
}
