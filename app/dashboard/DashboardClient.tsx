"use client";

import PageHeader from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { scoreBand, scoreColors } from "@/lib/scoring";
import { STAGE_LABELS } from "@/lib/stages";
import {
  BellRingingIcon,
  BriefcaseIcon,
  CoinsIcon,
  EyeIcon,
  GearIcon,
  ListChecksIcon,
  PlusCircleIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type RecentApp = {
  id: string;
  jobId: string;
  name: string;
  jobTitle: string;
  stage: string;
  score: number | null;
  appliedAt: string;
};

type Props = {
  jobCount: number;
  applicationCount: number;
  evaluationCount: number;
  /** Mean AI score across every evaluation, rounded; null when nothing is scored. */
  averageScore: number | null;
  aiBilledUsd: number;
  aiCapUsd: number;
  isAiEnabled: boolean;
  chartData: { date: string; applications: number }[];
  recentApplications: RecentApp[];
  /** New applications this person has not looked at yet. */
  reviewCount?: number;
  /** Applicants who answered a message nobody has read yet. */
  replyCount?: number;
  role: string | undefined;
  isSuperAdmin: boolean;
  tenantSlug: string;
  /** Read-only demo: nothing can be created or changed, and links stay inside /demo. */
  demo?: boolean;
};

/**
 * Stage is a state, not a colour code: one cool blue for anything the
 * instrument is still reading, green only once the outcome is settled, and
 * grey for what is out of play. Amber is reserved for the person-facing CTA,
 * never for a status.
 */
const stageTone: Record<string, string> = {
  NEW: "border-border bg-muted text-foreground",
  INTERVIEW: "border-cool/40 bg-cool-soft text-cool",
  OFFER: "border-ok/30 bg-ok-soft text-ok",
  HIRED: "border-ok/40 bg-ok-soft text-ok",
  REJECTED: "border-border bg-background text-muted-foreground",
};

function Metric({
  label,
  value,
  hint,
  href,
  valueColor,
}: {
  label: string;
  value: string | number;
  hint?: string;
  /** Makes the whole cell a link. */
  href?: string;
  valueColor?: string;
}) {
  const body = (
    <>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p
        className="tabular-nums text-2xl leading-none tracking-tight"
        style={valueColor ? { color: valueColor } : undefined}
      >
        {value}
      </p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </>
  );
  const base = "flex min-w-0 flex-col gap-1.5 p-5";
  return href ? (
    <Link
      href={href}
      className={`${base} transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring`}
    >
      {body}
    </Link>
  ) : (
    <div className={base}>{body}</div>
  );
}

function Panel({
  title,
  meta,
  children,
}: {
  title: string;
  meta?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex min-w-0 flex-col box border border-border bg-card">
      <header className="flex items-baseline justify-between gap-3 border-b border-border px-5 py-3">
        <h2 className="text-sm font-medium">{title}</h2>
        {meta && (
          <span className="tabular-nums text-xs text-muted-foreground">
            {meta}
          </span>
        )}
      </header>
      {children}
    </section>
  );
}

export function DashboardClient({
  jobCount,
  applicationCount,
  evaluationCount,
  averageScore,
  aiBilledUsd,
  aiCapUsd,
  isAiEnabled,
  chartData,
  recentApplications,
  reviewCount = 0,
  replyCount = 0,
  role,
  isSuperAdmin,
  tenantSlug,
  demo = false,
}: Props) {
  const listingsHref = demo ? "/demo/listings" : "/recruiter";
  const applicationsHref = demo ? "/demo/applications" : "/recruiter/all";
  const applicationHref = (id: string) =>
    demo ? `/demo/applications/${id}` : `/recruiter/applications/${id}`;
  const totalApps = chartData.reduce((sum, d) => sum + d.applications, 0);
  const spend = isAiEnabled
    ? `$${aiBilledUsd.toFixed(aiBilledUsd >= 10 ? 2 : 4)}`
    : "—";

  return (
    <main className="mx-auto flex w-full min-w-0 max-w-5xl flex-1 flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
      <PageHeader
        title="Dashboard"
        description="Overview of your recruitment activity"
        actions={
          demo ? (
            <Button asChild>
              <Link href="/signup">Create your own account</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="outline">
                <Link href={`/t/${tenantSlug}`}>
                  <EyeIcon data-icon="inline-start" />
                  Public page
                </Link>
              </Button>
              {role === "ADMIN" && (
                <Button asChild variant="outline">
                  <Link href="/admin">
                    <GearIcon data-icon="inline-start" />
                    Settings
                  </Link>
                </Button>
              )}
              <Button asChild>
                <Link href="/recruiter/add">
                  <PlusCircleIcon data-icon="inline-start" />
                  New listing
                </Link>
              </Button>
            </>
          )
        }
      />

      {(reviewCount > 0 || replyCount > 0) && !demo && (
        <Link
          href="/recruiter/todo"
          className="box flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border border-primary/40 bg-primary/5 px-4 py-3 transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex items-center gap-2 text-base font-medium">
            <BellRingingIcon className="size-5 text-primary" weight="fill" />
            {[
              replyCount > 0 &&
                `${replyCount} new ${replyCount === 1 ? "reply" : "replies"}`,
              reviewCount > 0 &&
                `${reviewCount} new ${reviewCount === 1 ? "application" : "applications"}`,
            ]
              .filter(Boolean)
              .join(" and ")}{" "}
            waiting
          </span>
          <span className="text-base font-medium text-primary">
            Go to To-do →
          </span>
        </Link>
      )}

      {/* Key figures: one surface, five cells, divided by seams. */}
      <section
        aria-label="Key figures"
        className="panel-grid grid-cols-2 lg:grid-cols-5 [&>*:last-child]:col-span-2 lg:[&>*:last-child]:col-span-1"
      >
        <Metric
          label="Listings"
          value={jobCount}
          hint={`${applicationCount} applications`}
          href={listingsHref}
        />
        <Metric
          label="Applications"
          value={applicationCount}
          hint={`${totalApps} in the last 30 days`}
          href={applicationsHref}
        />
        <Metric
          label="Average score"
          value={averageScore ?? "—"}
          hint={
            averageScore === null
              ? "Nothing scored yet"
              : `${scoreBand(averageScore).label} · of 100`
          }
          valueColor={
            averageScore === null ? undefined : scoreColors(averageScore).text
          }
          href={applicationsHref}
        />
        <Metric
          label="Evaluations"
          value={evaluationCount}
          hint="Scored by AI"
        />
        <Metric
          label="AI spend"
          value={spend}
          hint={isAiEnabled ? `of $${aiCapUsd.toFixed(2)} cap` : "AI disabled"}
        />
      </section>

      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Panel title="Applications over time" meta="Last 30 days">
          {totalApps === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-14 text-center">
              <BriefcaseIcon
                className="size-7 text-muted-foreground/50"
                weight="thin"
              />
              <p className="text-sm font-medium">No applications in 30 days</p>
              <p className="max-w-xs text-xs text-muted-foreground">
                Applications appear here as soon as someone applies through a
                listing&apos;s public page.
              </p>
              <Button asChild variant="outline" className="mt-1">
                <Link href={listingsHref}>Check your listings</Link>
              </Button>
            </div>
          ) : (
            <div
              role="img"
              aria-label={`Applications per day over the last 30 days: ${totalApps} in total.`}
              className="h-56 px-2 py-3"
            >
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={chartData}
                  margin={{ top: 4, right: 8, left: -20, bottom: 0 }}
                >
                  <defs>
                    <linearGradient
                      id="appGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor="var(--primary)"
                        stopOpacity={0.28}
                      />
                      <stop
                        offset="95%"
                        stopColor="var(--primary)"
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--border)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    tickFormatter={(val: string) => val.slice(5)}
                    tickLine={false}
                    axisLine={false}
                    minTickGap={24}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    tickLine={false}
                    axisLine={false}
                    width={40}
                  />
                  <Tooltip
                    cursor={{ stroke: "var(--border)" }}
                    contentStyle={{
                      background: "var(--card)",
                      border: "1px solid var(--border)",
                      borderRadius: "var(--radius)",
                      fontSize: "12px",
                      color: "var(--foreground)",
                    }}
                    labelFormatter={(val) =>
                      new Date(String(val)).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                      })
                    }
                  />
                  <Area
                    type="monotone"
                    dataKey="applications"
                    stroke="var(--primary)"
                    strokeWidth={1.5}
                    fill="url(#appGradient)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>

        <Panel
          title="Recent applications"
          meta={`${recentApplications.length} shown`}
        >
          {recentApplications.length > 0 ? (
            <ol className="divide-y divide-border">
              {recentApplications.map((app) => {
                const band = app.score === null ? null : scoreBand(app.score);
                return (
                  <li key={app.id}>
                    <Link
                      href={applicationHref(app.id)}
                      className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-muted/40"
                    >
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-sm font-medium">
                          {app.name}
                        </span>
                        <span className="truncate text-xs text-muted-foreground">
                          {app.jobTitle}
                        </span>
                      </span>
                      <span
                        className={`tabular-nums w-8 shrink-0 text-right text-sm ${
                          app.score === null
                            ? "text-muted-foreground"
                            : "font-semibold"
                        }`}
                        style={
                          app.score === null
                            ? undefined
                            : { color: scoreColors(app.score).text }
                        }
                        title={band?.label ?? "Not scored"}
                      >
                        {app.score ?? "—"}
                      </span>
                      <span
                        className={`shrink-0 rounded-md border px-1.5 py-0.5 text-xs font-medium ${
                          stageTone[app.stage] ?? stageTone.REJECTED
                        }`}
                      >
                        {STAGE_LABELS[app.stage as keyof typeof STAGE_LABELS] ??
                          app.stage}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          ) : (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
              <UsersIcon
                className="size-7 text-muted-foreground/50"
                weight="thin"
              />
              <p className="text-sm font-medium">No applications yet</p>
              <p className="max-w-xs text-xs text-muted-foreground">
                Share a listing&apos;s public page and applications land here.
              </p>
              <Button asChild variant="outline" className="mt-1">
                <Link href={listingsHref}>
                  <PlusCircleIcon data-icon="inline-start" />
                  {demo ? "See the listings" : "Create a listing"}
                </Link>
              </Button>
            </div>
          )}
        </Panel>
      </div>

      {/* The two figures that are only meaningful once AI is on. */}
      <section aria-label="AI usage" className="panel-grid grid-cols-2">
        <div className="flex min-w-0 items-center gap-3 p-5">
          <ListChecksIcon className="size-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">
              Evaluations this month
            </p>
            <p className="tabular-nums text-lg leading-tight">
              {evaluationCount}
            </p>
          </div>
        </div>
        <div className="flex min-w-0 items-center gap-3 p-5">
          <CoinsIcon className="size-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">AI spend this month</p>
            <p className="tabular-nums text-lg leading-tight">{spend}</p>
          </div>
        </div>
      </section>

      {isSuperAdmin && !demo && (
        <div>
          <Button asChild variant="ghost">
            <Link href="/admin/platform">
              <GearIcon data-icon="inline-start" />
              Platform settings
            </Link>
          </Button>
        </div>
      )}
    </main>
  );
}
