import { CandidateReviewDemo } from "@/components/candidate-review-demo";
import { ReadingPanel } from "@/components/hero-reading-panel";
import SiteFooter from "@/components/site-footer";
import { HiringShowcase } from "@/components/hiring-showcase";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DEMO_TENANT_SLUG } from "@/lib/demo";
import { BILLING_PLANS, planLink, type BillingPlan } from "@/lib/billing-plans";
import { prisma } from "@/lib/prisma";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Talentio – No-nonsense Recruitment Software for Small Businesses",
  description:
    "Tired of sorting through endless CVs? Talentio is an AI-powered applicant tracking system (ATS) for small businesses. Less paperwork. Better-informed hiring decisions.",
};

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

const PLANS: { key: BillingPlan; name: string; body: string; badge?: string }[] = [
  {
    key: "annual",
    name: "Annual plan",
    body: "Billed in full today and every year. Equivalent to $9 per month.",
    badge: "Save 23%",
  },
  {
    key: "monthly",
    name: "Monthly plan",
    body: "Billed today and every month.",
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
    <>
    <main>
      <section className="border-b border-border">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-16 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:py-24">
          <div>
            <h1 className="max-w-[20ch] text-[clamp(2.5rem,5vw+1rem,4.25rem)] font-extrabold">
              Tired of bullshit applications?
            </h1>
            <p className="mt-5 max-w-[32ch] text-[clamp(1.25rem,2vw+0.75rem,2rem)] font-medium leading-snug">
              We cut through the noise!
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
            <p className="mt-3 text-sm text-muted-foreground">Draft and preview your first job for free. No credit card required.</p>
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

      <section className="overflow-clip border-b border-border" aria-labelledby="how-it-works">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-6 py-16 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12 lg:py-24">
          <div>
            <h2 id="how-it-works" className="max-w-[24ch] text-[clamp(1.9rem,3.6vw,2.7rem)] font-bold">
              See which applicants meet your requirements — and why.
            </h2>
            <p className="mt-5 max-w-[42ch] text-[1.0625rem] leading-relaxed text-muted-foreground">
              See what supports a match, spot what’s missing and decide who moves forward.
            </p>
          </div>
          <HiringShowcase />
          <CandidateReviewDemo demoAvailable={Boolean(demo)} />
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
                    {new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 0 }).format(BILLING_PLANS[plan.key].amount / 100)}
                  </span>
                  <span className="text-sm text-muted-foreground"> / {BILLING_PLANS[plan.key].interval}</span>
                </p>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  {plan.body}
                </p>
                <div className="mt-4">
                  <Button asChild variant="outline"><Link href={planLink("/signup", plan.key)}>Choose {plan.key} plan</Link></Button>
                </div>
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
    </main>
      <SiteFooter marketing />
    </>
  );
}
