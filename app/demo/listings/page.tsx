import PageHeader from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getDemoTenant } from "@/lib/demo";
import { prisma } from "@/lib/prisma";
import {
  ArrowRightIcon,
  BriefcaseIcon,
  MapPinIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { notFound } from "next/navigation";

export const metadata = {
  title: "Demo — Listings",
};

/**
 * A read-only rendering of the recruiter dashboard for the demo tenant.
 *
 * This deliberately does not reuse app/recruiter: that page redirects to
 * /login, and the point of the demo is that nobody needs an account to see it.
 * Because there is no session behind this route, every mutating API would
 * answer 401 — there is simply no way to write from here.
 */
export default async function DemoListingsPage() {
  const tenant = await getDemoTenant();
  if (!tenant) notFound();

  const [jobs, candidateTotal] = await Promise.all([
    prisma.job.findMany({
      where: { tenantId: tenant.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        location: true,
        isActive: true,
        _count: { select: { applications: true } },
      },
    }),
    prisma.application.count({ where: { tenantId: tenant.id } }),
  ]);

  return (
    <div className="min-h-[89vh] bg-background">
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
        <PageHeader
          title="Job Listings"
          description={`${jobs.length} listings, ${candidateTotal} applications`}
        />

        {/* Listings */}
        {jobs.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center gap-3 py-14 text-center">
              <BriefcaseIcon className="size-10 text-muted-foreground" weight="thin" />
              <p className="text-sm font-semibold">No listings in the demo yet</p>
            </CardContent>
          </Card>
        ) : (
        <div className="flex flex-col gap-3">
            {jobs.map((job) => (
              <Card key={job.id} size="sm">
                <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-medium">{job.title}</p>
                      <Badge
                        variant={job.isActive ? "default" : "secondary"}
                        className="shrink-0 text-xs"
                      >
                        {job.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                      {job.location && (
                        <span className="flex items-center gap-1">
                          <MapPinIcon className="size-3 shrink-0" />
                          {job.location}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <UsersThreeIcon className="size-3 shrink-0" />
                        {job._count.applications}{" "}
                        {job._count.applications === 1 ? "application" : "applications"}
                      </span>
                    </div>
                  </div>

                  <Button asChild className="shrink-0 self-start sm:self-auto">
                    <Link href={`/demo/applications?job=${job.id}`}>
                      Applications
                      <ArrowRightIcon data-icon="inline-end" />
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Way out */}
        <div className="mt-8 flex flex-col items-center gap-2 box-in border border-dashed border-border px-6 py-8 text-center">
          <p className="text-sm font-medium">Want to run this on your own roles?</p>
          <p className="max-w-md text-xs text-muted-foreground">
            Create an account and you get your own organisation, your own job
            board and your own applications.
          </p>
          <Button asChild className="mt-1">
            <Link href="/signup">Create an account</Link>
          </Button>
        </div>
      </main>
    </div>
  );
}