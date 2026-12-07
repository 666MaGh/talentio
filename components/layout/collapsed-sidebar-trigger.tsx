"use client";

import { SidebarTrigger, useSidebar } from "@/components/ui/sidebar";

/**
 * On desktop the menu's toggle lives in the top bar while the sidebar is
 * collapsed, so the rail stays free of controls. Mobile has its own trigger.
 */
export default function CollapsedSidebarTrigger() {
  const { state } = useSidebar();
  if (state !== "collapsed") return null;
  return <SidebarTrigger className="-ms-1 hidden md:inline-flex" />;
}
