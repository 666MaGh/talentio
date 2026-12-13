import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DEMO_TENANT_SLUG } from "@/lib/demo";
import { scoreColors } from "@/lib/scoring";
import { stageToneClass } from "@/lib/stages";
import { prisma } from "@/lib/prisma";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Talentio – No-nonsense Recruitment Software for Small Businesses",
  description:
    "Tired of sorting through endless CVs? Talentio is an AI-powered applicant tracking system (ATS) for small businesses. Less paperwork. Better-informed hiring decisions.",
};

const STEPS = [
  {
    n: "01",
    title: "Tell us what you need.",
    body: "Create a job listing. Set your requirements. Ask the questions that actually matter.",
  },
  {
    n: "02",
    title: "Get the word out.",
    body: "Share your job listing wherever your next employee might be.",
  },
  {
    n: "03",
    title: "Meet the right people.",
    body: "Get a ranked shortlist. See who matches, who doesn’t and why. You make the call.",
  },
];

const INCLUDED = [
  {
    title: "Your own job page",
    body: "Your logo, your colour and one link to share anywhere.",
  },
  {
    title: "Replies in one place",
    body: "Message applicants from Talentio. Their replies land on the application, with a copy to your own inbox.",
  },
  {
    title: "Interview invites",
    body: "Save your booking link once. Send an invite and the applicant picks a time.",
  },
  {
    title: "Help writing the ad",
    body: "AI writes the first draft. You edit it and publish.",
  },
  {
    title: "A to-do list",
    body: "New applications, unread replies and invites you haven’t sent. See what’s waiting on you.",
  },
  {
    title: "No automatic rejections",
    body: "AI never rejects anyone, and applicants can ask for a review without it.",
  },
];

const PLANS = [
  {
    name: "12-month plan",
    price: "$9",
    body: "With a 12-month commitment. You save $32.40 a year.",
    badge: "Best value · Save 23%",
  },
  {
    name: "Month to month",
    price: "$11.70",
    body: "Pay one month at a time.",
  },
];

const TOP_UPS = [
  { credits: 50, price: "$9", perCredit: "18¢ per credit" },
  { credits: 200, price: "$25", perCredit: "12.5¢ per credit" },
  {
    credits: 500,
    price: "$49",
    perCredit: "Under 10¢ per credit",
    badge: "Best value",
  },
];

function ReadingPanel({ demoAvailable }: { demoAvailable: boolean }) {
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
              No gaps identified
            </li>
          </ul>
        </div>
      </div>

      {demoAvailable && (
        <div className="border-t border-border/50 px-5 py-3">
          <Link href="/demo?view=candidate" className="text-sm font-medium underline underline-offset-4 hover:text-primary">
            Explore this candidate
          </Link>
        </div>
      )}
    </article>
  );
}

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
      <section className="border-b border-border">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-16 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:py-24">
          <div>
            <h1 className="max-w-[20ch] text-[clamp(2.5rem,5vw+1rem,4.25rem)] font-extrabold">
              Tired of bullshit applications?
            </h1>
            <p className="mt-5 max-w-[32ch] text-[clamp(1.25rem,2vw+0.75rem,2rem)] font-medium leading-snug">
              See which applicants meet your requirements — and why.
            </p>
            <p className="mt-5 max-w-[46ch] text-[1.0625rem] leading-relaxed text-muted-foreground">
              Recruitment software for small businesses.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Button asChild>
                <Link href="/signup">Start hiring</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/demo">Explore the demo</Link>
              </Button>
              <a href="#pricing" className="text-sm font-medium underline underline-offset-4 hover:text-primary">
                Pricing
              </a>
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

          <ReadingPanel demoAvailable={Boolean(demo)} />
        </div>
      </section>

      <section className="border-b border-border">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
          <h2 className="max-w-[24ch] text-[clamp(1.75rem,2.5vw+1rem,2.5rem)] font-bold">
            A score means nothing without an explanation.
          </h2>
          <p className="mt-4 max-w-[58ch] text-[1.0625rem] leading-relaxed text-muted-foreground">
            Each score shows which requirements the applicant meets and where
            evidence is missing. Your team decides who moves forward and can
            see how each decision was made.
          </p>

          <div className="box mt-10 overflow-hidden border border-border">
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

      <section className="border-b border-border">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
          <h2 className="max-w-[24ch] text-[clamp(1.75rem,2.5vw+1rem,2.5rem)] font-bold">
            Hiring isn’t rocket science.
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

      <section className="border-b border-border">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
          <h2 className="max-w-[24ch] text-[clamp(1.75rem,2.5vw+1rem,2.5rem)] font-bold">
            Everything you need. Nothing you don’t.
          </h2>
          <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {INCLUDED.map((item) => (
              <div key={item.title}>
                <h3 className="text-sm font-medium">{item.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-border" aria-labelledby="pricing">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
          <h2 id="pricing" className="scroll-mt-24 text-[clamp(1.75rem,2.5vw+1rem,2.5rem)] font-bold">
            Plans and pricing
          </h2>
          <p className="mt-4 max-w-[58ch] text-[1.0625rem] leading-relaxed text-muted-foreground">
            Both plans include all features and 20 AI credits each month.
            Prices are in USD, excluding VAT.
          </p>
          <div className="mt-6 grid max-w-3xl gap-4 sm:grid-cols-2">
            {PLANS.map((plan) => (
              <div
                key={plan.name}
                className={`box border p-4 ${plan.badge ? "border-primary bg-primary/5" : "border-border"}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-medium">{plan.name}</h3>
                  {plan.badge && <Badge>{plan.badge}</Badge>}
                </div>
                <p className="mt-3">
                  <span className="measured text-4xl tracking-tight">
                    {plan.price}
                  </span>
                  <span className="text-sm text-muted-foreground"> / month</span>
                </p>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  {plan.body}
                </p>
              </div>
            ))}
          </div>

          <h3 className="mt-10 text-base font-semibold">What do 20 credits get you?</h3>
          <p className="mt-2 max-w-[58ch] text-base leading-relaxed text-muted-foreground">
            One credit writes one job ad or scores one application. With 20 credits,
            you can draft an ad and score 19 applications against its requirements.
          </p>
          <h3 className="mt-12 text-sm font-medium">Need more? Top up.</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Your monthly credits are used first. Credits you buy never expire.
          </p>
          <div className="mt-6 grid max-w-3xl gap-8 sm:grid-cols-3">
            {TOP_UPS.map((topUp) => (
              <div key={topUp.credits}>
                <div className="flex min-h-6 flex-wrap items-center gap-2">
                  <h4 className="text-sm font-medium">
                    {topUp.credits} credits
                  </h4>
                  {topUp.badge && <Badge>{topUp.badge}</Badge>}
                </div>
                <p className="measured mt-3 text-3xl tracking-tight">
                  {topUp.price}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  {topUp.perCredit}
                </p>
              </div>
            ))}
          </div>

        </div>
      </section>

      <section>
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
          <h2 className="max-w-[26ch] text-[clamp(1.75rem,2.5vw+1rem,2.5rem)] font-bold">
            Let’s move forward
          </h2>
          <p className="mt-4 text-[1.0625rem] leading-relaxed text-muted-foreground">
            You’ve got a business to run.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Button asChild>
              <Link href="/signup">Start hiring</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/demo">Explore the demo</Link>
            </Button>
          </div>
        </div>
      </section>
    </main>
  );
}
