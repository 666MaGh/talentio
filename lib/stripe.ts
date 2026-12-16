import Stripe from "stripe";
import type { BillingPlan } from "@/lib/billing-plans";

let client: Stripe | undefined;

export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Missing Stripe secret key");
  return client ??= new Stripe(key, { timeout: 10000, maxNetworkRetries: 1 });
}

export function billingPriceId(plan: BillingPlan): string {
  const id = plan === "annual" ? process.env.STRIPE_PRICE_ANNUAL : process.env.STRIPE_PRICE_MONTHLY;
  if (!id) throw new Error(`Missing Stripe price for ${plan} plan`);
  return id;
}

export function stripeCheckoutConfigured(): boolean {
  const { STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, STRIPE_PRICE_ANNUAL, STRIPE_PRICE_MONTHLY } = process.env;
  return Boolean(
    STRIPE_SECRET_KEY && STRIPE_WEBHOOK_SECRET && STRIPE_PRICE_ANNUAL && STRIPE_PRICE_MONTHLY &&
    STRIPE_PRICE_ANNUAL !== STRIPE_PRICE_MONTHLY,
  );
}
