import { randomUUID } from "node:crypto";
import type Stripe from "stripe";
import { BillingError } from "@/lib/billing-checkout-access";
import { BILLING_PLANS, parseBillingPlan, type BillingPlan } from "@/lib/billing-plans";
import { prisma } from "@/lib/prisma";
import { billingPriceId, getStripe, stripeCheckoutConfigured } from "@/lib/stripe";

function isEnded(status: string | null) {
  return status === "canceled" || status === "incomplete_expired";
}

async function subscriptionPrice(plan: BillingPlan) {
  const price = await getStripe().prices.retrieve(billingPriceId(plan));
  const expected = BILLING_PLANS[plan];
  if (!price.active || price.currency !== "usd" || price.unit_amount !== expected.amount ||
      price.billing_scheme !== "per_unit" || price.transform_quantity || price.tax_behavior !== "exclusive" ||
      price.recurring?.interval !== expected.interval || price.recurring.interval_count !== 1 ||
      price.recurring.usage_type !== "licensed" || price.recurring.trial_period_days) {
    throw new BillingError(503, "This plan is temporarily unavailable.");
  }
  return price.id;
}

async function ensureCustomer(tenantId: string, existingId: string | null) {
  if (existingId) return existingId;
  const customer = await getStripe().customers.create(
    { metadata: { tenantId } },
    { idempotencyKey: `customer:${tenantId}` },
  );
  await prisma.tenant.updateMany({
    where: { id: tenantId, stripeCustomerId: null },
    data: { stripeCustomerId: customer.id },
  });
  const tenant = await prisma.tenant.findUniqueOrThrow({
    where: { id: tenantId },
    select: { stripeCustomerId: true },
  });
  if (!tenant.stripeCustomerId) throw new BillingError(409, "Reload billing to continue.");
  return tenant.stripeCustomerId;
}

async function ensureNoSubscription(customer: string) {
  for await (const subscription of getStripe().subscriptions.list({ customer, status: "all", limit: 20 })) {
    if (!isEnded(subscription.status)) {
      throw new BillingError(409, "This workspace already has a subscription. Open Manage billing to view it.");
    }
  }
}

function billingReturnUrl(origin: string, jobId: string | null, outcome: "success" | "cancel") {
  const url = new URL("/recruiter/billing", origin);
  url.searchParams.set("checkout", outcome);
  if (jobId) url.searchParams.set("jobId", jobId);
  return url.href;
}

const billingFields = {
  isTrial: true,
  stripeCustomerId: true,
  stripeSubscriptionId: true,
  billingStatus: true,
  billingCheckoutAttempt: true,
  billingCheckoutPlan: true,
  billingCheckoutJobId: true,
  billingCheckoutSessionId: true,
} as const;

async function checkoutSession(input: {
  tenantId: string;
  attempt: string;
  customer: string;
  plan: BillingPlan;
  jobId: string | null;
  origin: string;
  sessionId: string | null;
}): Promise<Stripe.Checkout.Session> {
  const sessions = getStripe().checkout.sessions;
  if (input.sessionId) return sessions.retrieve(input.sessionId);
  const price = await subscriptionPrice(input.plan);
  const session = await sessions.create({
    mode: "subscription",
    customer: input.customer,
    client_reference_id: input.tenantId,
    metadata: { tenantId: input.tenantId },
    subscription_data: { metadata: { tenantId: input.tenantId } },
    line_items: [{ price, quantity: 1 }],
    allowed_payment_method_types: ["card"],
    currency: "usd",
    adaptive_pricing: { enabled: false },
    automatic_tax: { enabled: true },
    billing_address_collection: "required",
    tax_id_collection: { enabled: true },
    customer_update: { address: "auto", name: "auto" },
    success_url: billingReturnUrl(input.origin, input.jobId, "success"),
    cancel_url: billingReturnUrl(input.origin, input.jobId, "cancel"),
  }, { idempotencyKey: `checkout:${input.attempt}` });
  const saved = await prisma.tenant.updateMany({
    where: { id: input.tenantId, billingCheckoutAttempt: input.attempt },
    data: { billingCheckoutSessionId: session.id },
  });
  if (!saved.count) throw new BillingError(409, "The checkout changed. Try again.");
  // Stripe can replay the original creation response after a retry.
  return sessions.retrieve(session.id);
}

export async function openSubscriptionCheckout(tenantId: string, plan: BillingPlan, jobId: string | null, origin: string) {
  if (!stripeCheckoutConfigured()) throw new BillingError(503, "Billing is not configured yet.");
  let tenant = await prisma.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: billingFields });
  if (!tenant.isTrial || (tenant.stripeSubscriptionId && !isEnded(tenant.billingStatus))) {
    throw new BillingError(409, "This workspace already has access or a billing agreement.");
  }
  await subscriptionPrice(plan);
  const customer = await ensureCustomer(tenantId, tenant.stripeCustomerId);
  await ensureNoSubscription(customer);

  for (let retry = 0; retry < 4; retry++) {
    const attempt = tenant.billingCheckoutAttempt;
    if (attempt) {
      const currentPlan = parseBillingPlan(tenant.billingCheckoutPlan);
      if (!currentPlan) throw new BillingError(503, "The saved checkout could not be loaded.");
      const session = await checkoutSession({
        tenantId, customer, origin, attempt, plan: currentPlan,
        jobId: tenant.billingCheckoutJobId, sessionId: tenant.billingCheckoutSessionId,
      });
      if (session.status === "open" && session.url && currentPlan === plan && tenant.billingCheckoutJobId === jobId) {
        return session.url;
      }
      if (session.status === "open") {
        await getStripe().checkout.sessions.expire(session.id);
      } else if (session.status === "complete") {
        const subscriptionId = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
        if (!subscriptionId || !isEnded((await getStripe().subscriptions.retrieve(subscriptionId)).status)) {
          throw new BillingError(409, "Checkout completed. Reload billing to see your subscription.");
        }
      } else if (session.status !== "expired") {
        throw new BillingError(409, "Your checkout is still processing. Please try again.");
      }
    }

    await prisma.tenant.updateMany({
      where: { id: tenantId, isTrial: true, billingCheckoutAttempt: attempt },
      data: {
        billingCheckoutAttempt: randomUUID(),
        billingCheckoutPlan: plan,
        billingCheckoutJobId: jobId,
        billingCheckoutSessionId: null,
      },
    });
    tenant = await prisma.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: billingFields });
    if (!tenant.isTrial || (tenant.stripeSubscriptionId && !isEnded(tenant.billingStatus))) {
      throw new BillingError(409, "Your subscription changed. Reload billing to continue.");
    }
  }
  throw new BillingError(409, "Another administrator is changing checkout. Please try again.");
}
