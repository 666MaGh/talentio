export const BILLING_PLANS = {
  annual: { amount: 10800, interval: "year" },
  monthly: { amount: 1170, interval: "month" },
} as const;

export type BillingPlan = keyof typeof BILLING_PLANS;

export function parseBillingPlan(value: unknown): BillingPlan | null {
  return value === "annual" || value === "monthly" ? value : null;
}

export function planLink(path: string, plan: BillingPlan | null) {
  return plan ? `${path}?plan=${plan}` : path;
}
