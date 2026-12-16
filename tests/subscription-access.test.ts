import assert from "node:assert/strict";
import test from "node:test";
import { hasPublishingAccess } from "../lib/subscription-access";

const now = new Date("2026-12-14T12:00:00Z");

test("a paid workspace loses access when its paid period ends even with a delayed webhook", () => {
  const tenant = { isTrial: false, billingStatus: "active", billingPeriodEnd: now };
  assert.equal(hasPublishingAccess(tenant, new Date(now.getTime() - 1)), true);
  assert.equal(hasPublishingAccess(tenant, now), false);
});

test("existing workspaces keep their access and a new trial cannot publish", () => {
  const unmanaged = { billingStatus: null, billingPeriodEnd: null };
  assert.equal(hasPublishingAccess({ ...unmanaged, isTrial: false }, now), true);
  assert.equal(hasPublishingAccess({ ...unmanaged, isTrial: true }, now), false);
});
