import SignOutButton from "@/app/recruiter/SignOutButton";
import TenantSwitcher from "@/components/tenant-switcher";
import BrandLogo from "@/components/brand-logo";
import MobileMenu from "@/components/mobile-menu";
import ThemeToggle from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { auth } from "@/lib/auth";
import { COMPANY_NAME } from "@/lib/brand";
import { isSuperAdminEmail } from "@/lib/super-admin";
import { getActiveTenant, listMyTenants } from "@/lib/tenant";
import Image from "next/image";
import Link from "next/link";

type Props = {
  /** Optional back link shown left of the logo area */
  backHref?: string;
  backLabel?: string;
};

type NavLink = { href: string; label: string };

const navLink =
  "inline-flex h-10 shrink-0 items-center rounded-md px-3 text-base font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";

/**
 * The public header. Three zones in one row: identity on the left, the app's
 * destinations in the middle, and the account controls on the right. Every
 * zone can shrink, and only the organisation name truncates — a control never
 * gets clipped because a label next to it grew.
 */
export default async function SiteHeader({ backHref, backLabel }: Props) {
  const session = await auth();
  const email = session?.user?.email;

  // The role and the tenant list come from the membership, not the user row.
  const active = await getActiveTenant();
  const role = active?.membership.role;
  const isSuperAdmin = isSuperAdminEmail(email);
  const tenants = email ? await listMyTenants() : [];

  const appLinks: NavLink[] = email
    ? [
        { href: "/dashboard", label: "Dashboard" },
        { href: "/recruiter", label: "Listings" },
        ...(role === "ADMIN" ? [{ href: "/admin", label: "Settings" }] : []),
        ...(isSuperAdmin
          ? [{ href: "/admin/platform", label: "Platform" }]
          : []),
      ]
    : [];

  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 md:px-6">
        <div className="flex min-w-0 items-center gap-1">
          {backHref && (
            <Button
              asChild
              variant="ghost"
              className="shrink-0 text-muted-foreground hover:text-foreground"
            >
              <Link href={backHref}>← {backLabel ?? "Back"}</Link>
            </Button>
          )}

          <Link
            href="/"
            aria-label={`${COMPANY_NAME} home`}
            className="-ms-1 flex shrink-0 items-center rounded-md px-1 py-2 text-foreground transition-colors hover:text-primary"
          >
            <BrandLogo className="h-5" />
          </Link>
          {active && (
            <>
              <span aria-hidden="true" className="mx-2 h-5 w-px shrink-0 bg-border" />
              <Link
                href={`/t/${active.tenant.slug}`}
                className="flex min-w-0 items-center gap-2 rounded-md px-1 py-2 text-base font-medium text-muted-foreground transition-colors hover:text-primary"
              >
                {active.tenant.logoUrl && (
                  // A tenant's own mark, beside the platform wordmark.
                  <Image
                    src={active.tenant.logoUrl}
                    alt=""
                    width={24}
                    height={24}
                    className="size-6 shrink-0 rounded object-contain"
                    unoptimized
                  />
                )}
                <span className="max-w-[7rem] truncate tracking-tight sm:max-w-[14rem]">
                  {active.tenant.name}
                </span>
              </Link>
            </>
          )}
        </div>

        {appLinks.length > 0 && (
          <nav aria-label="Primary" className="hidden items-center gap-0.5 md:flex">
            {appLinks.map((link) => (
              <Link key={link.href} href={link.href} className={navLink}>
                {link.label}
              </Link>
            ))}
          </nav>
        )}

        <div className="ms-auto flex min-w-0 shrink-0 items-center gap-1">
          {email ? (
            <>
              <TenantSwitcher
                tenants={tenants}
                activeTenantId={active?.tenant.id ?? null}
              />
              <ThemeToggle />
              <span className="hidden max-w-48 truncate rounded-full bg-muted px-3 py-1.5 text-sm text-muted-foreground xl:block">
                {email}
              </span>
              <span className="hidden md:inline-flex">
                <SignOutButton />
              </span>
              <MobileMenu
                email={email}
                role={role}
                isSuperAdmin={isSuperAdmin}
              />
            </>
          ) : (
            <>
              <Link
                href="/demo"
                className={`${navLink} hidden sm:inline-flex`}
              >
                Demo
              </Link>
              <ThemeToggle />
              <Button
                asChild
                variant="ghost"
                className="hidden text-muted-foreground hover:text-foreground sm:inline-flex"
              >
                <Link href="/signup">Sign up</Link>
              </Button>
              <Button
                asChild
                className="hidden sm:inline-flex"
              >
                <Link href="/login">Log in</Link>
              </Button>
              <MobileMenu email={null} role={null} isSuperAdmin={false} />
            </>
          )}
        </div>
      </div>
    </header>
  );
}
