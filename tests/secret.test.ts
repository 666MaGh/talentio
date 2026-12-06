import assert from "node:assert/strict";
import test from "node:test";

import { decryptSecret, encryptSecret } from "../lib/secret";

test("a stored secret round-trips and is not stored in clear", () => {
  process.env.AUTH_SECRET = "test-secret-a";
  const stored = encryptSecret("sk-or-v1-abc");
  assert.ok(!stored.includes("sk-or-v1-abc"));
  assert.equal(decryptSecret(stored), "sk-or-v1-abc");
});

test("a secret cannot be decrypted after AUTH_SECRET changes", () => {
  process.env.AUTH_SECRET = "test-secret-a";
  const stored = encryptSecret("sk-or-v1-abc");
  process.env.AUTH_SECRET = "test-secret-b";
  assert.equal(decryptSecret(stored), null);
});
