import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CHALLENGE_TTL_MS,
  takeChallenge,
  verifyPasskeyLogin,
  type ChallengeRecord,
  type PasskeyLoginDeps,
  type StoredPasskey,
} from "../lib/passkeys";
import { relyingParty } from "../lib/relying-party";

const NOW = new Date("2026-12-05T12:00:00Z");
const RP = { name: "Talentio", rpID: "talentio.cloud", origin: "https://talentio.cloud" };

function challenge(over: Partial<ChallengeRecord> = {}): ChallengeRecord {
  return {
    challenge: "abc",
    purpose: "login",
    userId: null,
    expiresAt: new Date(NOW.getTime() + CHALLENGE_TTL_MS),
    ...over,
  };
}

/** A store that hands each challenge out once, like the database delete. */
function once(record: ChallengeRecord): (id: string) => Promise<ChallengeRecord | null> {
  let left: ChallengeRecord | null = record;
  return async () => {
    const taken = left;
    left = null;
    return taken;
  };
}

const PASSKEY: StoredPasskey = {
  id: "cred-1",
  publicKey: new Uint8Array([1, 2, 3]),
  counter: 4,
  transports: ["internal"],
  user: { id: "u1", email: "a@b.se", role: "ADMIN" },
};

function loginDeps(over: Partial<PasskeyLoginDeps> = {}) {
  const used: { id: string; counter: number }[] = [];
  const deps: PasskeyLoginDeps = {
    deleteChallenge: once(challenge()),
    findPasskey: async (id) => (id === PASSKEY.id ? PASSKEY : null),
    verify: async () => ({ verified: true, counter: 5, backedUp: true }),
    recordUse: async (id, use) => void used.push({ id, counter: use.counter }),
    ...over,
  };
  return { deps, used };
}

const REQUEST = { response: JSON.stringify({ id: "cred-1", response: {} }), challengeId: "c1" };

test("the relying party comes from APP_URL and nothing else", () => {
  assert.deepEqual(relyingParty("https://talentio.cloud/"), RP);
  assert.equal(relyingParty("http://localhost:3000")?.rpID, "localhost");
  assert.equal(relyingParty(undefined), null);
  assert.equal(relyingParty("not a url"), null);
});

test("a challenge works once, for its own purpose, user and time", async () => {
  const take = once(challenge());
  assert.equal(await takeChallenge(take, "c1", "login", null, NOW), "abc");
  assert.equal(await takeChallenge(take, "c1", "login", null, NOW), null);
  assert.equal(await takeChallenge(once(challenge()), "c1", "register", null, NOW), null);
  assert.equal(await takeChallenge(once(challenge({ expiresAt: NOW })), "c1", "login", null, NOW), null);
  const mine = challenge({ purpose: "register", userId: "u1" });
  assert.equal(await takeChallenge(once(mine), "c1", "register", "u2", NOW), null);
  assert.equal(await takeChallenge(once(mine), "c1", "register", "u1", NOW), "abc");
  assert.equal(await takeChallenge(once(challenge()), undefined, "login", null, NOW), null);
});

test("a verified passkey signs its owner in and records the use", async () => {
  const { deps, used } = loginDeps();
  assert.deepEqual(await verifyPasskeyLogin(deps, REQUEST, RP, NOW), PASSKEY.user);
  assert.deepEqual(used, [{ id: "cred-1", counter: 5 }]);
});

test("a replayed sign-in is refused", async () => {
  const { deps } = loginDeps();
  assert.ok(await verifyPasskeyLogin(deps, REQUEST, RP, NOW));
  assert.equal(await verifyPasskeyLogin(deps, REQUEST, RP, NOW), null);
});

test("nobody is signed in when anything is off", async () => {
  const cases: [Partial<PasskeyLoginDeps>, typeof REQUEST][] = [
    [{ findPasskey: async () => null }, REQUEST],
    [{ deleteChallenge: async () => null }, REQUEST],
    [{ verify: async () => ({ verified: false, counter: 0, backedUp: false }) }, REQUEST],
    [{ verify: async () => { throw new Error("bad signature"); } }, REQUEST],
    [{}, { ...REQUEST, response: "not json" }],
    [{}, { ...REQUEST, response: "null" }],
  ];
  for (const [over, request] of cases) {
    const { deps, used } = loginDeps(over);
    assert.equal(await verifyPasskeyLogin(deps, request, RP, NOW), null);
    assert.equal(used.length, 0);
  }
});
