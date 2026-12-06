"use client";

import {
  BriefcaseIcon,
  ChartBarIcon,
  CheckSquareIcon,
  FingerprintIcon,
  KanbanIcon,
  GearIcon,
  GlobeIcon,
  ListChecksIcon,
  SignOutIcon,
  UsersThreeIcon,
  type Icon as PhosphorIcon,
} from "@phosphor-icons/react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import BrandLogo from "@/components/brand-logo";
import { signOut } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";

type NavItem = {
  label: string;
  href: string;
  icon: PhosphorIcon;
  /** A count shown beside the label; hidden at zero. */
  badge?: number;
};

export default function AppSidebar({
  email,
  role,
  isSuperAdmin = false,
  tenantName,
  tenantSlug,
  todoCount = 0,
}: {
  email?: string | null;
  role?: string | null;
  isSuperAdmin?: boolean;
  tenantName?: string | null;
  tenantSlug: string;
  /** Open to-dos for this person, shown on the To-do item. */
  todoCount?: number;
}) {
  const pathname = usePathname() ?? "";
  const isAdmin = role === "ADMIN";
  const roleLabel = isAdmin ? "Admin" : "Recruiter";
  const initial = (email?.[0] ?? "?").toUpperCase();
  const { setOpenMobile } = useSidebar();

  const navItems: NavItem[] = [
    { label: "Dashboard", href: "/dashboard", icon: ChartBarIcon },
    { label: "Listings", href: "/recruiter", icon: BriefcaseIcon },
    { label: "Applications", href: "/recruiter/all", icon: UsersThreeIcon },
    { label: "Kanban", href: "/recruiter/board", icon: KanbanIcon },
    {
      label: "To-do",
      href: "/recruiter/todo",
      icon: CheckSquareIcon,
      badge: todoCount,
    },
    ...(isAdmin ? [{ label: "Settings", href: "/admin", icon: GearIcon }] : []),
    ...(isSuperAdmin
      ? [{ label: "Platform", href: "/admin/platform", icon: GlobeIcon }]
      : []),
    { label: "Public page", href: `/t/${tenantSlug}`, icon: ListChecksIcon },
  ];

  function isActive(href: string): boolean {
    // Exact match for the two index pages, so /admin does not light up on /admin/platform.
    if (href === "/dashboard" || href === "/admin") return pathname === href;
    // Listings owns the job boards; /recruiter/all is Applications.
    // An applicant's own page belongs to Applications.
    if (href === "/recruiter/all")
      return (
        pathname === href || pathname.startsWith("/recruiter/applications")
      );
    if (href === "/recruiter")
      return pathname === href || pathname.startsWith("/recruiter/jobs");
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild size="lg">
              <Link href="/dashboard">
                <span className="hidden aspect-square size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground group-data-[collapsible=icon]:flex">
                  <BriefcaseIcon className="size-4" weight="fill" />
                </span>
                <span className="grid min-w-0 flex-1 gap-1.5 text-left leading-tight group-data-[collapsible=icon]:hidden">
                  <BrandLogo className="h-5! w-auto! justify-self-start" />
                  {tenantName && (
                    <span className="truncate text-sm text-sidebar-foreground/70">
                      {tenantName}
                    </span>
                  )}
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
              {navItems.map((item) => (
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
                  {item.badge ? (
                    <SidebarMenuBadge
                      aria-label={`${item.badge} open`}
                      className="bg-primary text-primary-foreground peer-hover/menu-button:text-primary-foreground peer-data-active/menu-button:text-primary-foreground"
                    >
                      {item.badge > 99 ? "99+" : item.badge}
                    </SidebarMenuBadge>
                  ) : null}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg">
                  <span className="flex aspect-square size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-accent text-xs font-semibold uppercase text-sidebar-accent-foreground">
                    {initial}
                  </span>
                  <span className="grid min-w-0 flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden">
                    <span className="truncate text-base font-semibold">
                      {email ?? "Signed in"}
                    </span>
                    <span className="truncate text-sm text-sidebar-foreground/70">
                      {roleLabel}
                    </span>
                  </span>
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                side="top"
                align="start"
                className="min-w-56"
              >
                <DropdownMenuItem asChild>
                  <Link href="/recruiter/account" onClick={() => setOpenMobile(false)}>
                    <FingerprintIcon />
                    Account & passkeys
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => signOut({ callbackUrl: "/" })}
                >
                  <SignOutIcon />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
