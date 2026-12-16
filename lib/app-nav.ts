import {
  BriefcaseIcon,
  ChartBarIcon,
  CheckSquareIcon,
  CreditCardIcon,
  FingerprintIcon,
  GearIcon,
  GlobeIcon,
  KanbanIcon,
  UsersThreeIcon,
  type Icon as PhosphorIcon,
} from "@phosphor-icons/react";

export type AppNavItem = {
  label: string;
  href: string;
  icon: PhosphorIcon;
  adminOnly?: boolean;
  superAdminOnly?: boolean;
  /** False keeps the page reachable and titled without listing it in the sidebar. */
  inSidebar?: boolean;
};

export const APP_NAV: readonly AppNavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: ChartBarIcon },
  { label: "Listings", href: "/recruiter", icon: BriefcaseIcon },
  { label: "Applications", href: "/recruiter/all", icon: UsersThreeIcon },
  { label: "Kanban", href: "/recruiter/board", icon: KanbanIcon },
  { label: "To-do", href: "/recruiter/todo", icon: CheckSquareIcon },
  { label: "Platform", href: "/admin/platform", icon: GlobeIcon, superAdminOnly: true },
  { label: "Billing", href: "/recruiter/billing", icon: CreditCardIcon, adminOnly: true },
  { label: "Settings", href: "/admin", icon: GearIcon, adminOnly: true },
  {
    label: "Account & passkeys",
    href: "/recruiter/account",
    icon: FingerprintIcon,
    inSidebar: false,
  },
];

export function isNavItemActive(pathname: string, href: string): boolean {
  if (href === "/dashboard" || href === "/admin") return pathname === href;
  if (href === "/recruiter/all") {
    return pathname === href || pathname.startsWith("/recruiter/applications");
  }
  if (href === "/recruiter") {
    return pathname === href || pathname.startsWith("/recruiter/jobs");
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function currentNavItem(pathname: string): AppNavItem | undefined {
  return APP_NAV.find((item) => isNavItemActive(pathname, item.href));
}
