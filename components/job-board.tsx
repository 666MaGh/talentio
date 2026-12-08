import { Badge } from "@/components/ui/badge";
import { heroImageSources } from "@/lib/hero-image";
import { publicJobWhere } from "@/lib/job-visibility";
import { prisma } from "@/lib/prisma";
import { runWithDbContext } from "@/lib/db-context";
import { sanitizeRichText } from "@/lib/sanitize-html";
import {
    ArrowRightIcon,
    BriefcaseIcon,
    MapPinIcon,
} from "@phosphor-icons/react/dist/ssr";
import Image from "next/image";
import Link from "next/link";
import JobSearchInput from "@/app/JobSearchInput";

export interface JobBoardTenant {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string | null;
  heroHeadline?: string | null;
  heroImageUrl?: string | null;
}

/** Shown when the organisation has not written its own line. */
const DEFAULT_HEADLINE =
  "Explore open roles and find your next opportunity. Every application is reviewed thoughtfully.";

/**
 * The public job board for one tenant. Every link is prefixed with the tenant
 * slug, so two organisations can both post "senior-developer" without their
 * public URLs colliding.
 */
export default async function JobBoard({
  tenant,
  search = "",
}: {
  tenant: JobBoardTenant;
  search?: string;
}) {
  const base = `/t/${tenant.slug}`;

  const listings = await runWithDbContext({ tenantId: tenant.id }, () =>
    prisma.job.findMany({
      where: publicJobWhere({
        tenantId: tenant.id,
        ...(search
          ? {
              OR: [
                { title: { contains: search } },
                { location: { contains: search } },
              ],
            }
          : {}),
      }),
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        location: true,
      },
    }),
  );

  const safeListings = listings.map((listing) => ({
    ...listing,
    description: sanitizeRichText(listing.description),
  }));

  const hero = tenant.heroImageUrl ? heroImageSources(tenant.heroImageUrl) : null;

  return (
    <div className="flex min-h-[89vh] flex-col bg-background">

      {/* Hero: the company image fills the section, and the text sits on a frosted glass card over it. */}
      <section className="relative overflow-hidden border-b border-border bg-linear-to-br from-background via-muted/30 to-background">
        {hero ? (
          <>
            {/* A stored image is served at each width, so the browser picks the smallest that fits. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={hero.src}
              srcSet={hero.srcSet}
              sizes="100vw"
              alt=""
              className="pointer-events-none absolute inset-0 size-full object-cover"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-linear-to-b from-background/10 via-background/25 to-background/70"
            />
          </>
        ) : (
          <>
            {/* Decorative grid */}
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.03]"
              style={{
                backgroundImage:
                  "linear-gradient(to right,currentColor 1px,transparent 1px),linear-gradient(to bottom,currentColor 1px,transparent 1px)",
                backgroundSize: "40px 40px",
              }}
            />
            {/* Warm orange glow on a muted gray base, shown until the organisation uploads its own image. */}
            <div className="pointer-events-none absolute -top-24 -right-24 size-96 rounded-full bg-[oklch(72%_0.13_50/0.35)] blur-3xl dark:bg-[oklch(60%_0.11_50/0.22)]" />
            <div className="pointer-events-none absolute -bottom-16 -left-16 size-72 rounded-full bg-[oklch(80%_0.06_60/0.4)] blur-3xl dark:bg-[oklch(45%_0.04_60/0.3)]" />
          </>
        )}

        <div className="relative mx-auto flex max-w-6xl px-4 py-16 sm:py-24 md:px-6">
          <div className="box flex w-full max-w-xl flex-col gap-5 p-6 [--outer-radius:2rem] [--padding:1.5rem] border border-white/60 bg-card/50 backdrop-blur-xl backdrop-saturate-150 supports-backdrop-filter:bg-card/35 shadow-[inset_0_1px_0_rgb(255_255_255/0.6),0_30px_60px_-30px_rgb(0_0_0/0.35)] dark:border-white/10 dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.12),0_30px_60px_-30px_rgb(0_0_0/0.6)]">
            <div className="flex items-start justify-between gap-4">
              {tenant.logoUrl && (
                <Image
                  src={tenant.logoUrl}
                  alt={`${tenant.name} logo`}
                  width={64}
                  height={64}
                  className="size-16 rounded-lg object-contain"
                  priority
                  unoptimized
                />
              )}
              <div className="ms-auto inline-flex w-fit items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3.5 py-1 text-xs font-medium text-primary">
                <BriefcaseIcon className="size-3.5" weight="fill" />
                We&apos;re hiring
              </div>
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-foreground">
              <span className="text-primary">{tenant.name}</span>
            </h1>
            <p className="max-w-md text-base text-foreground/80 leading-relaxed">
              {tenant.heroHeadline ?? DEFAULT_HEADLINE}
            </p>
          </div>
        </div>
      </section>

      <main className="flex-1">
        <div className="mx-auto max-w-6xl px-4 py-8 md:px-6 flex flex-col gap-8 lg:flex-row lg:items-start lg:gap-8">

        {/* Left — search + listings */}
        <div className="flex-1 min-w-0">
          {/* Section header */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <BriefcaseIcon className="size-5 text-primary" weight="fill" />
              <h2 className="text-lg font-semibold">Open Positions</h2>
              <Badge variant="secondary">
                {listings.length} {listings.length === 1 ? "role" : "roles"}
              </Badge>
            </div>
          </div>

          {/* Search */}
          <div className="mb-4">
            <JobSearchInput defaultValue={search} />
          </div>

          {/* Listings */}
          {listings.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-4 box-in border border-dashed border-border bg-muted/30 px-6 py-14 text-center">
              <div className="flex size-14 items-center justify-center rounded-full bg-muted">
                <BriefcaseIcon className="size-7 text-muted-foreground" weight="duotone" />
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-sm font-medium text-foreground">
                  {search ? "No matching positions" : "No open positions right now"}
                </p>
                <p className="text-xs text-muted-foreground max-w-xs">
                  {search
                    ? "Try a different search term."
                    : "We\u2019re not actively hiring at the moment. Check back soon \u2014 new roles are posted regularly."}
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {safeListings.map((listing) => (
                <Link
                  key={listing.id}
                  href={`${base}/jobs/${listing.slug}`}
                  className="group box block border border-border bg-card transition-[border-color,box-shadow] duration-150 hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <div className="flex items-start justify-between gap-4 p-5">
                    <div className="flex min-w-0 flex-col gap-1.5">
                      <p className="font-semibold text-sm text-foreground group-hover:text-primary transition-colors duration-150 truncate">
                        {listing.title}
                      </p>
                      {listing.location && (
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <MapPinIcon className="size-3 shrink-0" />
                          <span>{listing.location}</span>
                        </div>
                      )}
                      <div
                        className="prose text-muted-foreground line-clamp-2 mt-0.5 leading-relaxed **:text-muted-foreground"
                        dangerouslySetInnerHTML={{ __html: listing.description }}
                      />
                    </div>
                    <div className="flex shrink-0 items-center gap-2 pt-0.5">
                      <span className="hidden text-xs font-medium text-primary opacity-0 transition-opacity duration-150 group-hover:opacity-100 sm:block">
                        Apply
                      </span>
                      <ArrowRightIcon
                        className="size-4 text-muted-foreground transition-[transform,color] duration-150 group-hover:translate-x-0.5 group-hover:text-primary"
                      />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Right — Get Started card (sticky on desktop) */}
        {/* <div className="w-full lg:w-72 shrink-0">
          <Card className="lg:sticky lg:top-8">
            <CardHeader>
              <CardTitle>Get Started</CardTitle>
              <CardDescription>Choose your destination</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              
              <Button
                asChild
                variant="outline"
                className="w-full justify-start gap-3"
              >
                <Link href="/recruiter">
                  <MagnifyingGlass data-icon="inline-start" weight="regular" />
                  Recruiter Dashboard
                </Link>
              </Button>
              <Separator />
              <Button
                asChild
                variant="ghost"
                className="w-full justify-start gap-3"
              >
                <Link href="/api-docs">
                  <BookOpenText data-icon="inline-start" weight="regular" />
                  API Documentation
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div> */}

      </div>
    </main>

  </div>
  );
}
