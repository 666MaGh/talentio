import assert from "node:assert/strict";
import { test } from "node:test";

import { publicJobWhere } from "../lib/job-visibility";

/**
 * An archived Job is retired, not deleted: it leaves the public board and the
 * default list, and keeps its Applications. Every public Job query builds its
 * `where` with `publicJobWhere`, so the rule lives in one place.
 */

test("a public job query is published and not archived", () => {
  assert.deepEqual(publicJobWhere({ tenantId: "tenant-1" }), {
    tenantId: "tenant-1",
    isActive: true,
    archivedAt: null,
  });
});

test("a caller cannot reopen an unpublished or archived job", () => {
  assert.deepEqual(
    publicJobWhere({ id: "job-1", isActive: false, archivedAt: new Date(0) }),
    { id: "job-1", isActive: true, archivedAt: null },
  );
});