import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DEMO_TENANT_SLUG } from "@/lib/demo";
import { scoreColors } from "@/lib/scoring";
import { stageToneClass } from "@/lib/stages";
import { prisma } from "@/lib/prisma";
import {
  BriefcaseIcon,
  ClockIcon,
  ListChecksIcon,
} from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";

const STEPS = [
  {
    n: "01",
    title: "Post the role",
    body: "Create a listing, add the requirements that matter, and ask the conditions that need a yes or no.",
  },
  {
    n: "02",
    title: "Share the link",
    body: "Every listing gets a public page under your organisation's own address.",
  },
  {
    n: "03",
    title: "Read the shortlist",
    body: "Candidates arrive ranked, with the reasoning and the provenance behind each score.",
  },
];

const CARRIES = [
  {
    icon: ListChecksIcon,
    label: "The score",
    body: "A 0 to 100 figure in one of three fixed bands, with the evidence behind every requirement.",
  },
  {
    icon: ClockIcon,
    label: "The provenance",
    body: "Which model ran, which prompt, which evaluator version. Stored so a decision can be explained later.",
  },
  {
    icon: BriefcaseIcon,
    label: "The record",
    body: "Every state change is kept, so you can see who moved a candidate and when.",
  },
];

/**
 * The signature: one candidate, exactly as the backend ApplicantCard renders
 * them — same sections, same classes, same score tint — so the landing page
 * shows the product as it is, with sample data and no links.
 */
function ReadingPanel() {
  const colors = scoreColors(92);

  return (
    <article className="flex min-w-0 flex-col box overflow-hidden border border-border/50 bg-card">
      <div className="flex items-start justify-between gap-3 px-5 py-4">
        <div className="min-w-0">
          <p className="block truncate text-lg font-semibold tracking-tight">
            Anna Lindberg
          </p>
          <p className="measured mt-1 truncate text-sm text-muted-foreground">
            Senior Frontend Developer
          </p>
        </div>
        <Badge variant="outline" className={`shrink-0 ${stageToneClass("NEW")}`}>
          New
        </Badge>
      </div>

      <div className="px-5 py-4" style={{ backgroundColor: colors.tint }}>
        <div className="flex items-end gap-3">
          <span
            className="measured text-5xl leading-none font-normal tracking-tight"
            style={{ color: colors.text }}
          >
            92
          </span>
          <span className="measured pb-1 text-sm text-muted-foreground">
            of 100, strong match
          </span>
        </div>
      </div>

      <div className="bg-muted/60 px-5 py-3">
        <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
          Seven years building React applications, including two design systems
          used by several product teams. Strong accessibility background.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-px bg-border/50">
        <div className="bg-card px-5 py-3">
          <p className="measured text-xs font-medium uppercase tracking-wide text-muted-foreground">strengths</p>
          <ul className="mt-1.5 flex flex-col gap-1">
            <li className="text-sm text-muted-foreground">
              <span className="text-ok">+</span> 7 years of React in production
            </li>
            <li className="text-sm text-muted-foreground">
              <span className="text-ok">+</span> Built a design system
            </li>
          </ul>
        </div>
        <div className="bg-card px-5 py-3">
          <p className="measured text-xs font-medium uppercase tracking-wide text-muted-foreground">gaps</p>
          <ul className="mt-1.5 flex flex-col gap-1">
            <li className="text-sm text-muted-foreground">
              <span className="text-bad">−</span> No server-side rendering at scale
            </li>
          </ul>
        </div>
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-border/50 px-5 py-3">
        <p className="measured truncate text-xs text-cool">
          evaluator v2 · 2026-11-21 09:14
        </p>
        <p className="measured text-xs text-muted-foreground">model: mock</p>
      </div>
    </article>
  );
}

/** Console's audit trail: a spine, a person in amber, a time in cool. */
const TRAIL = [
  {
    event: "Received",
    actor: "Anna Lindberg",
    kind: "person",
    time: "09:14",
    reason: "CV and screening answers arrived through the public listing.",
  },
  {
    event: "Evaluated",
    actor: "evaluator v2",
    kind: "instrument",
    time: "09:14",
    reason: "Score 92, in the strong match band.",
  },
  {
    event: "Shortlisted",
    actor: "Erik Sandström",
    kind: "person",
    time: "09:20",
    reason: "A person read the reasoning and agreed with the ranking.",
  },
];

export default async function Home() {
  const demo = await prisma.tenant.findUnique({
    where: { slug: DEMO_TENANT_SLUG },
    select: { name: true, slug: true },
  });

  return (
    <main>
      {/* ── Hero ── */}
      <section className="border-b border-border">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-16 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:py-24">
          <div>
            <h1 className="max-w-[20ch] text-[clamp(2.5rem,5vw+1rem,4.25rem)] font-medium">
              Every application, read and scored.
            </h1>
            <p className="mt-6 max-w-[46ch] text-[1.0625rem] leading-relaxed text-muted-foreground">
              Talentio reads every CV against your requirements and shows the
              evidence behind every score.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Button asChild>
                <Link href="/signup">Create an account</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/demo">Explore the demo</Link>
              </Button>
            </div>
            {demo && (
              <p className="mt-6 text-xs text-muted-foreground">
                Or read a live example at{" "}
                <Link
                  href={`/t/${demo.slug}`}
                  className="text-foreground underline decoration-border underline-offset-4 hover:text-primary"
                >
                  {demo.name}
                </Link>
              </p>
            )}
          </div>

          <ReadingPanel />
        </div>
      </section>

      {/* ── The trail ── */}
      <section className="border-b border-border">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
          <h2 className="max-w-[24ch] text-[clamp(1.75rem,2.5vw+1rem,2.5rem)] font-medium">
            A decision you can explain.
          </h2>
          <p className="mt-4 max-w-[58ch] text-[1.0625rem] leading-relaxed text-muted-foreground">
            Every score stores the model, the prompt and the evaluator version
            behind it, and every state change keeps who made it. When someone
            asks why a candidate sits where they do, the answer is in the
            record.
          </p>

          <div className="mt-10 overflow-hidden rounded-lg border border-border">
            {TRAIL.map((row, i) => (
              <div
                key={row.event}
                className={`grid gap-2 px-5 py-4 sm:grid-cols-[7rem_9rem_4rem_1fr] sm:items-baseline sm:gap-4 ${
                  i > 0 ? "border-t border-border" : ""
                }`}
              >
                <p className="measured text-xs text-muted-foreground">
                  {row.event.toLowerCase()}
                </p>
                <p
                  className={`text-xs ${
                    row.kind === "person" ? "text-primary" : "text-cool"
                  }`}
                >
                  {row.actor}
                </p>
                <p className="measured text-xs text-cool">{row.time}</p>
                <p className="text-xs text-muted-foreground">{row.reason}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── What a score carries ── */}
      <section className="border-b border-border">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
          <h2 className="max-w-[24ch] text-[clamp(1.75rem,2.5vw+1rem,2.5rem)] font-medium">
            What a score carries.
          </h2>
          <div className="panel-grid mt-10 sm:grid-cols-3">
            {CARRIES.map((c) => (
              <div key={c.label} className="px-5 py-6">
                <c.icon className="size-5 text-primary" weight="duotone" />
                <h3 className="mt-4 text-sm font-medium">{c.label}</h3>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  {c.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="border-b border-border">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
          <h2 className="max-w-[24ch] text-[clamp(1.75rem,2.5vw+1rem,2.5rem)] font-medium">
            Three steps to a shortlist.
          </h2>
          <div className="mt-10 grid gap-8 sm:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.n}>
                <p className="measured text-xs text-primary">{s.n}</p>
                <h3 className="mt-3 text-sm font-medium">{s.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  {s.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Closing band ── */}
      <section>
        <div className="mx-auto max-w-6xl px-6 py-16 text-center lg:py-20">
          <h2 className="mx-auto max-w-[26ch] text-[clamp(1.75rem,2.5vw+1rem,2.5rem)] font-medium">
            Read your first shortlist today.
          </h2>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Button asChild>
              <Link href="/signup">Create an account</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/demo">Open the demo</Link>
            </Button>
          </div>
        </div>
      </section>
    </main>
  );
}