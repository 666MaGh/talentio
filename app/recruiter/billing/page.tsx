import PageHeader from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { parseBillingPlan } from "@/lib/billing-plans";
import { withDbContextScope } from "@/lib/db-context";
import { requirePageTenant } from "@/lib/page-guard";
import { stripeCheckoutConfigured } from "@/lib/stripe";
import { hasPublishingAccess } from "@/lib/subscription-access";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { redirect } from "next/navigation";
import { publicationAccess } from "../publication-access";
import BillingActions from "./BillingActions";
import PaymentPending from "./PaymentPending";

export const metadata = { title: "Billing" };

export default withDbContextScope(async function BillingPage({ searchParams }: {
  searchParams: Promise<{ plan?: string; jobId?: string; checkout?: string }>;
}) {
  const { session, active } = await requirePageTenant();
  if (active.membership.role !== "ADMIN" || publicationAccess(active, session.user.email) === "demo") {
    redirect("/recruiter");
  }
  const { plan, jobId, checkout } = await searchParams;
  const [billing, listing] = await Promise.all([
    prisma.tenant.findUniqueOrThrow({
      where: { id: active.tenant.id },
      select: {
        isTrial: true,
        stripeCustomerId: true,
        stripeSubscriptionId: true,
        billingStatus: true,
        billingPlan: true,
        billingPeriodEnd: true,
      },
    }),
    typeof jobId === "string" && jobId.length <= 128
      ? prisma.job.findFirst({ where: { id: jobId, tenantId: active.tenant.id }, select: { id: true, title: true } })
      : null,
  ]);

  const restricted = !hasPublishingAccess(billing);
  const hasPaidPlan = Boolean(billing.stripeSubscriptionId && !restricted);
  const listingHref = listing ? `/recruiter/jobs/${encodeURIComponent(listing.id)}/overview` : null;
  if (checkout === "success" && hasPaidPlan && listingHref) redirect(listingHref);

  const status = billing.billingStatus;
  const ended = status === "canceled" || status === "incomplete_expired";
  const needsPayment = status === "past_due" || status === "unpaid";
  const waiting = checkout === "success" && restricted && !needsPayment && !ended && status !== "paused";
  const showPlans = restricted && (!billing.stripeSubscriptionId || ended) && !waiting;
  const checkoutConfigured = stripeCheckoutConfigured();
  const planLabel = billing.billingPlan === "annual" ? "Annual" : billing.billingPlan === "monthly" ? "Monthly" : "Paid";
  let summary = "This workspace has existing access. Billing is managed outside Stripe.";
  if (hasPaidPlan) summary = `${planLabel} plan active.`;
  else if (needsPayment) summary = "Payment is overdue. Open the billing portal to update your payment details.";
  else if (ended) summary = "Your previous subscription has ended. Choose a plan to publish again.";
  else if (status === "paused") summary = "Your subscription is paused. Open the billing portal to review it.";
  else if (billing.stripeSubscriptionId) summary = "Your subscription is awaiting activation.";
  else if (restricted) summary = "Your workspace is on a free trial. A paid plan unlocks publishing and AI features.";

  return (
    <main className="mx-auto flex min-h-[89vh] w-full max-w-4xl flex-col gap-6 px-4 py-6 md:px-8">
      <PageHeader title="Billing" description={active.tenant.name} />
      {listingHref && listing && (
        <Link className="w-fit text-sm font-medium underline underline-offset-4" href={listingHref}>
          Back to {listing.title}
        </Link>
      )}
      <section className="box grid gap-2 border border-border bg-card p-4">
        <h2 className="text-lg font-semibold">Subscription</h2>
        <p>{summary}</p>
        {hasPaidPlan && billing.billingPeriodEnd && (
          <p className="text-sm text-muted-foreground">Current paid period ends {billing.billingPeriodEnd.toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "UTC" })}.</p>
        )}
        {checkout === "cancel" && restricted && <p role="status">Checkout canceled. You can return to your draft or choose a plan.</p>}
        {waiting && <PaymentPending />}
      </section>
      {showPlans && !checkoutConfigured && (
        <p role="status" className="text-sm text-muted-foreground">Online checkout is currently unavailable. You can continue working on your drafts.</p>
      )}
      <BillingActions
        key={active.tenant.id}
        tenantId={active.tenant.id}
        jobId={listing?.id}
        initialPlan={parseBillingPlan(plan)}
        showPlans={showPlans && checkoutConfigured}
        canOpenPortal={Boolean(billing.stripeCustomerId)}
      />
      {checkout === "success" && hasPaidPlan && !listing && (
        <Button asChild className="w-fit"><Link href="/recruiter">Open listings</Link></Button>
      )}
    </main>
  );
});
