import assert from "node:assert/strict";
import { test } from "node:test";

import { publicJobWhere } from "../lib/job-visibility";

const now = new Date("2026-12-01T00:00:00Z");
const paidOrLegacy = { isTrial: false, OR: [{ billingStatus: null }, { billingPeriodEnd: { gt: now } }] };

/**
 * An archived Job is retired, not deleted: it leaves the public board and the
 * default list, and keeps its Applications. Every public Job query builds its
 * `where` with `publicJobWhere`, so the rule lives in one place.
 */

test("a public job query is published, unarchived, and outside a trial workspace", () => {
  assert.deepEqual(publicJobWhere({ tenantId: "tenant-1" }, now), {
    tenantId: "tenant-1",
    isActive: true,
    archivedAt: null,
    tenant: paidOrLegacy,
  });
});

test("a caller cannot expose an unpublished, archived, or trial listing", () => {
  assert.deepEqual(
    publicJobWhere({ id: "job-1", isActive: false, archivedAt: new Date(0), tenant: { isTrial: true } }, now),
    { id: "job-1", isActive: true, archivedAt: null, tenant: paidOrLegacy },
  );
});