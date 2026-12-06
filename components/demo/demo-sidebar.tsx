"use client";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import BrandLogo from "@/components/brand-logo";
import { COMPANY_NAME } from "@/lib/brand";
import {
  BriefcaseIcon,
  ChartBarIcon,
  KanbanIcon,
  UsersThreeIcon,
  type Icon as PhosphorIcon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";

type NavItem = { label: string; href: string; icon: PhosphorIcon };

const NAV: NavItem[] = [
  { label: "Dashboard", href: "/demo", icon: ChartBarIcon },
  { label: "Listings", href: "/demo/listings", icon: BriefcaseIcon },
  { label: "Applications", href: "/demo/applications", icon: UsersThreeIcon },
  { label: "Kanban", href: "/demo/board", icon: KanbanIcon },
];

/**
 * The sidebar a recruiter sees, with the demo organisation's name and only the
 * destinations that make sense without an account.
 */
export default function DemoSidebar({ tenantName }: { tenantName: string }) {
  const pathname = usePathname() ?? "";
  const { setOpenMobile } = useSidebar();

  // /demo/jobs/* belongs to Listings; /demo itself is the Dashboard.
  const isActive = (href: string) =>
    href === "/demo"
      ? pathname === "/demo"
      : href === "/demo/listings"
        ? pathname === href || pathname.startsWith("/demo/jobs")
        : href === "/demo/applications"
          ? pathname === href || pathname.startsWith(`${href}/`)
          : pathname === href;

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild size="lg">
              <Link href="/demo">
                <span className="hidden aspect-square size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground group-data-[collapsible=icon]:flex">
                  <BriefcaseIcon className="size-4" weight="fill" />
                </span>
                <span className="grid min-w-0 flex-1 gap-1.5 text-left leading-tight group-data-[collapsible=icon]:hidden">
                  <BrandLogo className="h-5! w-auto! justify-self-start" />
                  <span className="truncate text-sm text-sidebar-foreground/70">
                    {tenantName} · {COMPANY_NAME} demo
                  </span>
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    asChild
                    isActive={isActive(item.href)}
                    tooltip={item.label}
                  >
                    <Link href={item.href} onClick={() => setOpenMobile(false)}>
                      <item.icon />
                      <span>{item.label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="gap-3 p-4 group-data-[collapsible=icon]:hidden">
        <p className="text-sm text-sidebar-foreground/70">
          Sample data. Nothing here is saved.
        </p>
        <Button asChild className="self-start">
          <Link href="/signup">Create your own account</Link>
        </Button>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
