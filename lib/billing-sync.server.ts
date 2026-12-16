import type Stripe from "stripe";
import { billingStateFor, type SubscriptionSnapshot } from "@/lib/billing-sync";
import { prisma } from "@/lib/prisma";
import { getStripe, billingPriceId } from "@/lib/stripe";

export async function syncBillingCustomer(customerId: string) {
  const tenant = await prisma.tenant.findUnique({
    where: { stripeCustomerId: customerId },
    select: { id: true, isTrial: true, stripeSubscriptionId: true, billingPeriodEnd: true, billingSyncVersion: true },
  });
  if (!tenant) return;

  const annual = billingPriceId("annual");
  const monthly = billingPriceId("monthly");
  const subscriptions: SubscriptionSnapshot[] = [];
  for await (const sub of getStripe().subscriptions.list({
    customer: customerId, status: "all", expand: ["data.latest_invoice"], limit: 100,
  })) {
    if (sub.metadata.tenantId !== tenant.id) continue;
    const item = sub.items.data.length === 1 && !sub.items.has_more ? sub.items.data[0] : null;
    const price = item?.price.id;
    const invoice = sub.latest_invoice;
    const paid = typeof invoice === "object" && invoice?.status === "paid";
    subscriptions.push({
      id: sub.id,
      tenantId: sub.metadata.tenantId,
      created: sub.created,
      plan: price === annual ? "annual" : price === monthly ? "monthly" : null,
      status: sub.status,
      invoicePaid: paid,
      periodEnd: item ? new Date(item.current_period_end * 1000) : null,
    });
  }
  const state = billingStateFor(tenant, subscriptions, new Date());
  if (!state) return;

  const updated = await prisma.tenant.updateMany({
    where: { id: tenant.id, stripeCustomerId: customerId, billingSyncVersion: tenant.billingSyncVersion },
    data: { ...state, billingSyncVersion: { increment: 1 } },
  });
  if (!updated.count) throw new Error("Concurrent billing sync. Retry from current Stripe state.");
}

export function eventCustomerId(event: Stripe.Event) {
  switch (event.type) {
    case "checkout.session.completed":
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.paused":
    case "customer.subscription.resumed":
    case "invoice.paid":
    case "invoice.payment_failed": {
      const customer = event.data.object.customer;
      return typeof customer === "string" ? customer : customer?.id;
    }
    default:
      return null;
  }
}
