import { isDemoAccountEmail } from "@/lib/demo-account";
import AppSidebar from "@/components/app-sidebar";
import AppSectionTitle from "@/components/layout/app-section-title";
import SiteFooter from "@/components/site-footer";
import SiteHeader from "@/components/site-header";
import TenantSwitcher from "@/components/tenant-switcher";
import ThemeToggle from "@/components/theme-toggle";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { auth } from "@/lib/auth";
import { hasStaleSessionCookie } from "@/lib/page-guard";
import { isSuperAdminEmail } from "@/lib/super-admin";
import { getActiveTenant, listMyTenants } from "@/lib/tenant";
import { loadTodos } from "@/lib/todos";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

/**
 * Shell for signed-in app pages (dashboard, recruiter, admin): a sidebar on
 * the left and the page inset on the right, following shadcn-admin's
 * authenticated layout. The sidebar's open state is kept in a cookie so a
 * refresh keeps it as the user left it.
 *
 * This is the single guard for the app routes: a page under /dashboard,
 * /recruiter or /admin never renders without a session. Only the platform
 * admin is allowed through without an active tenant, because they run the
 * platform itself rather than one organisation's work.
 */
export default async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect(
      (await hasStaleSessionCookie()) ? "/login?reason=stale" : "/login",
    );
  }

  const active = await getActiveTenant();
  if (!active) {
    if (!isSuperAdminEmail(session.user?.email)) redirect("/login");
    // SiteChrome hides the root header on app routes, so bring it back here.
    return (
      <div className="flex min-h-svh flex-col">
        <SiteHeader />
        {children}
        <SiteFooter />
      </div>
    );
  }

  const tenants = await listMyTenants();
  const isAdmin = active.membership.role === "ADMIN";
  const todoCount = (
    await loadTodos({
      tenantId: active.tenant.id,
      ownerId: isAdmin ? undefined : session.user.id,
    })
  ).length;
  const cookieStore = await cookies();
  const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false";

  return (
    <TooltipProvider>
      <SidebarProvider defaultOpen={defaultOpen}>
        <AppSidebar
          email={session?.user?.email}
          role={active.membership.role}
          isSuperAdmin={isSuperAdminEmail(session?.user?.email)}
          tenantName={active.tenant.name}
          tenantSlug={active.tenant.slug}
          todoCount={todoCount}
          demo={isDemoAccountEmail(session.user.email)}
          trial={active.tenant.isTrial}
        />
        {/* A div rather than SidebarInset: the pages render their own <main>. */}
        <div className="relative flex min-w-0 flex-1 flex-col bg-background">
          <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b border-border/60 bg-background/80 px-4 backdrop-blur">
            <SidebarTrigger className="-ms-1 md:hidden" />
            <span aria-hidden="true" className="h-4 w-px bg-border" />
            <AppSectionTitle />
            <div className="ms-auto flex items-center gap-2">
              <TenantSwitcher
                tenants={tenants}
                activeTenantId={active.tenant.id}
              />
              <ThemeToggle />
            </div>
          </header>
          {active.tenant.isTrial && (
            <p className="border-b border-border bg-muted/50 px-4 py-2 text-sm text-muted-foreground">
              <strong className="text-foreground">Trial workspace.</strong> Create and preview listings privately. Publishing and AI features require an active plan.
            </p>
          )}
          {children}
        </div>
      </SidebarProvider>
    </TooltipProvider>
  );
}
