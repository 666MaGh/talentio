"use client";

import {
  ArrowLineLeftIcon,
  ArrowLineRightIcon,
  FingerprintIcon,
  HouseIcon,
  PlusIcon,
  ListChecksIcon,
  SignOutIcon,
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
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import BrandLogo from "@/components/brand-logo";
import { APP_NAV, isNavItemActive } from "@/lib/app-nav";
import { signOut } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";

type SidebarLink = {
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
  demo = false,
  trial = false,
}: {
  email?: string | null;
  role?: string | null;
  isSuperAdmin?: boolean;
  tenantName?: string | null;
  tenantSlug: string;
  /** Open to-dos for this person, shown on the To-do item. */
  todoCount?: number;
  demo?: boolean;
  trial?: boolean;
}) {
  const pathname = usePathname() ?? "";
  const isAdmin = role === "ADMIN";
  const roleLabel = isAdmin ? "Admin" : "Recruiter";
  const initial = (email?.[0] ?? "?").toUpperCase();
  const { setOpenMobile, toggleSidebar, state } = useSidebar();
  const collapseLabel = state === "expanded" ? "Collapse menu" : "Expand menu";
  const CollapseIcon = state === "expanded" ? ArrowLineLeftIcon : ArrowLineRightIcon;

  const counts: Record<string, number> = { "/recruiter/todo": todoCount };
  const visible = APP_NAV.filter(
    (item) =>
      item.inSidebar !== false &&
      !(demo && item.href === "/recruiter/billing") &&
      (!item.adminOnly || isAdmin) &&
      (!item.superAdminOnly || isSuperAdmin),
  );
  const workLinks: SidebarLink[] = [
    ...visible.map((item) => ({ ...item, badge: counts[item.href] })),
    ...(!trial ? [{ label: "Public page", href: `/t/${tenantSlug}`, icon: ListChecksIcon }] : []),
    ...(demo ? [
      { label: "Create your own workspace", href: "/signup", icon: PlusIcon },
      { label: "Back to Talentio", href: "/", icon: HouseIcon },
    ] : []),
  ];

  function renderLink({ label, href, icon: Icon, badge }: SidebarLink) {
    return (
      <SidebarMenuItem key={href}>
        <SidebarMenuButton
          asChild
          isActive={isNavItemActive(pathname, href)}
          tooltip={label}
        >
          <Link href={href} onClick={() => setOpenMobile(false)}>
            <Icon />
            <span>{label}</span>
          </Link>
        </SidebarMenuButton>
        {badge ? (
          <SidebarMenuBadge
            aria-label={`${badge} open`}
            className="bg-primary text-primary-foreground peer-hover/menu-button:text-primary-foreground peer-data-active/menu-button:text-primary-foreground"
          >
            {badge > 99 ? "99+" : badge}
          </SidebarMenuBadge>
        ) : null}
      </SidebarMenuItem>
    );
  }

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="group-data-[collapsible=icon]:hidden">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild size="lg">
              <Link href={demo ? "/" : "/dashboard"} aria-label={demo ? "Talentio home" : "Dashboard"} onClick={() => setOpenMobile(false)}>
                <span className="grid min-w-0 flex-1 gap-1.5 text-left leading-tight">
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
            <SidebarMenu>{workLinks.map(renderLink)}</SidebarMenu>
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
                    {demo ? "Account" : "Account & passkeys"}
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
        <SidebarSeparator />
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={toggleSidebar} tooltip={collapseLabel}>
              <CollapseIcon />
              <span>{collapseLabel}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
