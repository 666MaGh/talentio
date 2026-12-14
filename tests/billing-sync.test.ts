import assert from "node:assert/strict";
import { test } from "node:test";
import { billingStateFor, type SubscriptionSnapshot } from "../lib/billing-sync";

const now = new Date("2026-12-14T12:00:00Z");
const tenant = { id: "org", stripeSubscriptionId: null, isTrial: true, billingPeriodEnd: null };
const subscription: SubscriptionSnapshot = {
  id: "sub", tenantId: "org", created: 1, status: "active", plan: "annual",
  invoicePaid: true, periodEnd: new Date("2027-12-14T12:00:00Z"),
};

test("only a settled workspace subscription opens publishing", () => {
  assert.deepEqual(billingStateFor(tenant, [subscription], now), {
    stripeSubscriptionId: "sub", billingPlan: "annual", billingStatus: "active",
    billingPeriodEnd: subscription.periodEnd, isTrial: false,
  });
  assert.equal(billingStateFor(tenant, [{ ...subscription, invoicePaid: false }], now)?.isTrial, true);
  assert.equal(billingStateFor(tenant, [{ ...subscription, plan: null }], now)?.isTrial, true);
  assert.equal(billingStateFor(tenant, [{ ...subscription, tenantId: "other" }], now), null);
});

test("an open renewal invoice preserves the paid period up to its end", () => {
  const paidUntil = new Date("2026-12-15T12:00:00Z");
  const paid = {
    ...tenant,
    stripeSubscriptionId: subscription.id,
    billingPeriodEnd: paidUntil,
    isTrial: false,
  };
  const renewing = { ...subscription, invoicePaid: false };
  assert.equal(billingStateFor(paid, [renewing], now)?.billingPeriodEnd, paidUntil);
  assert.equal(billingStateFor(paid, [renewing], paidUntil)?.isTrial, true);
});

test("canceling a paid subscription restores the publishing restriction", () => {
  const paid = { ...tenant, stripeSubscriptionId: subscription.id, isTrial: false };
  const canceled = { ...subscription, status: "canceled" };
  assert.equal(billingStateFor(paid, [canceled], now)?.isTrial, true);
});
