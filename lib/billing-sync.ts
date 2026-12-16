import type { BillingPlan } from "./billing-plans";

export type SubscriptionSnapshot = {
  id: string;
  tenantId: string | null;
  created: number;
  status: string;
  plan: BillingPlan | null;
  invoicePaid: boolean;
  periodEnd: Date | null;
};

type Workspace = {
  id: string;
  stripeSubscriptionId: string | null;
  isTrial: boolean;
  billingPeriodEnd: Date | null;
};

export function billingStateFor(tenant: Workspace, subscriptions: SubscriptionSnapshot[], now: Date) {
  const managed = subscriptions.filter((sub) => sub.tenantId === tenant.id);
  const byNewest = managed.sort((a, b) => b.created - a.created || b.id.localeCompare(a.id));

  function paidThrough(sub: SubscriptionSnapshot) {
    if (!sub.plan || sub.status !== "active") return null;
    // A renewal invoice can be open before the previously paid term ends.
    const end = sub.invoicePaid ? sub.periodEnd
      : !tenant.isTrial && sub.id === tenant.stripeSubscriptionId ? tenant.billingPeriodEnd : null;
    return end && end > now ? end : null;
  }

  const selected = byNewest.find((sub) => paidThrough(sub)) ?? byNewest[0];
  if (!selected) {
    if (!tenant.stripeSubscriptionId) return null;
    return { stripeSubscriptionId: null, billingStatus: "canceled", billingPlan: null, billingPeriodEnd: null, isTrial: true };
  }
  const end = paidThrough(selected);
  return {
    stripeSubscriptionId: selected.id,
    billingPlan: selected.plan,
    billingStatus: selected.status,
    billingPeriodEnd: end,
    isTrial: !end,
  };
}
