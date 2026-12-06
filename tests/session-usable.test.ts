import assert from "node:assert/strict";
import test from "node:test";

import { isSessionUsable } from "../lib/session-usable";

test("a session is unusable when the account is gone", () => {
  assert.equal(
    isSessionUsable({ userExists: false, membershipCount: 1, isSuperAdmin: false }),
    false,
  );
});

test("a session is unusable when the account belongs to no organisation", () => {
  assert.equal(
    isSessionUsable({ userExists: true, membershipCount: 0, isSuperAdmin: false }),
    false,
  );
});

test("a session is usable when the account belongs to an organisation", () => {
  assert.equal(
    isSessionUsable({ userExists: true, membershipCount: 1, isSuperAdmin: false }),
    true,
  );
});

test("a platform admin is usable without an organisation", () => {
  assert.equal(
    isSessionUsable({ userExists: true, membershipCount: 0, isSuperAdmin: true }),
    true,
  );
});

test("a platform admin is still unusable when the account is gone", () => {
  assert.equal(
    isSessionUsable({ userExists: false, membershipCount: 0, isSuperAdmin: true }),
    false,
  );
});
