"use client";

import { currentNavItem } from "@/lib/app-nav";
import { usePathname } from "next/navigation";

export default function AppSectionTitle() {
  const pathname = usePathname() ?? "";
  const item = currentNavItem(pathname);
  if (!item) return null;

  const Icon = item.icon;
  return (
    <span className="flex min-w-0 items-center gap-2 text-base font-semibold tracking-tight">
      <Icon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
      <span className="truncate">{item.label}</span>
    </span>
  );
}
