import DemoResetButton from "@/components/demo/demo-reset-button";
import DemoSidebar from "@/components/demo/demo-sidebar";
import { DemoStoreProvider } from "@/components/demo/demo-store";
import ThemeToggle from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getDemoTenant } from "@/lib/demo";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";

/**
 * The demo wears the same shell as the signed-in app, so a visitor sees what a
 * recruiter sees. There is no session behind it: the pages under /demo read the
 * seeded demo organisation and never write.
 */
export default async function DemoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const tenant = await getDemoTenant();
  if (!tenant) notFound();

  const cookieStore = await cookies();
  const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false";

  return (
    <DemoStoreProvider>
    <TooltipProvider>
      <SidebarProvider defaultOpen={defaultOpen}>
        <DemoSidebar tenantName={tenant.name} />
        <div className="relative flex min-w-0 flex-1 flex-col bg-background">
          <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b border-border/60 bg-background/80 px-4 backdrop-blur">
            <SidebarTrigger className="-ms-1" />
            <span aria-hidden="true" className="me-2 h-4 w-px bg-border" />
            <p className="truncate text-sm text-muted-foreground">
              <span className="font-medium text-foreground">Demo.</span> Fictional
              candidates. Changes stay in your browser.
            </p>
            <div className="ms-auto flex items-center gap-2">
              <DemoResetButton />
              <ThemeToggle />
              <Button asChild variant="ghost" className="hidden sm:inline-flex">
                <Link href="/login">Log in</Link>
              </Button>
              <Button asChild>
                <Link href="/signup">Sign up</Link>
              </Button>
            </div>
          </header>
          {children}
        </div>
      </SidebarProvider>
    </TooltipProvider>
    </DemoStoreProvider>
  );
}
