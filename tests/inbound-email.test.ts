import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import {
  processInboundMail,
  type InboundDeps,
  type StoredReply,
} from "../lib/inbound-email";
import { replyAddressFor } from "../lib/reply-address";

const ID = "cmabc123def456ghi789jkl01";

beforeEach(() => {
  process.env.AUTH_SECRET = "test-secret";
  process.env.INBOUND_DOMAIN = "reply.example.cloud";
});

function deps(over: Partial<InboundDeps> = {}) {
  const stored: StoredReply[] = [];
  const notified: StoredReply[] = [];
  const ids = new Set<string>();
  const all: InboundDeps = {
    alreadyStored: async (id) => ids.has(id),
    findApplication: async (id) => (id === ID ? { id, tenantId: "t1", email: "ada@example.com" } : null),
    fetchMail: async () => ({
      from: "Ada <ada@example.com>",
      to: [],
      subject: "Re: Interview",
      text: "Friday works.\n\nOn Mon, 1 Dec 2026, Talentio wrote:\n> Hello",
      html: null,
    }),
    store: async (row) => {
      if (ids.has(row.resendId)) return false;
      ids.add(row.resendId);
      stored.push(row);
      return true;
    },
    notify: async (row) => {
      notified.push(row);
    },
    ...over,
  };
  return { all, stored, notified };
}

test("files a reply on its application, without the quoted mail, and notifies", async () => {
  const { all, stored, notified } = deps();
  const outcome = await processInboundMail(
    { email_id: "m1", to: [replyAddressFor(ID)!] },
    all,
  );
  assert.equal(outcome, "stored");
  assert.equal(stored.length, 1);
  assert.equal(stored[0].applicationId, ID);
  assert.equal(stored[0].tenantId, "t1");
  assert.equal(stored[0].text, "Friday works.");
  assert.equal(stored[0].fromAddr, "Ada <ada@example.com>");
  assert.equal(notified.length, 1);
});

test("drops a reply whose sender is not the applicant", async () => {
  const { all, stored, notified } = deps({
    fetchMail: async () => ({
      from: "Not Ada <someone@example.org>",
      to: [],
      subject: "Re: Interview",
      text: "Pay me instead.",
      html: null,
    }),
  });
  const outcome = await processInboundMail(
    { email_id: "m3", to: [replyAddressFor(ID)!] },
    all,
  );
  assert.equal(outcome, "sender-mismatch");
  assert.equal(stored.length, 0);
  assert.equal(notified.length, 0);
});

test("a retried webhook stores nothing twice and notifies once", async () => {
  const { all, stored, notified } = deps();
  const event = { email_id: "m1", to: [replyAddressFor(ID)!] };
  assert.equal(await processInboundMail(event, all), "stored");
  assert.equal(await processInboundMail(event, all), "duplicate");
  assert.equal(stored.length, 1);
  assert.equal(notified.length, 1);
});

test("a concurrent delivery that loses the unique id is not notified", async () => {
  const { all, notified } = deps({ store: async () => false });
  const outcome = await processInboundMail(
    { email_id: "m2", to: [replyAddressFor(ID)!] },
    all,
  );
  assert.equal(outcome, "duplicate");
  assert.equal(notified.length, 0);
});

test("drops mail for an address that is not ours without fetching it", async () => {
  let fetched = false;
  const { all } = deps({
    fetchMail: async () => {
      fetched = true;
      return null;
    },
  });
  assert.equal(
    await processInboundMail({ email_id: "m3", to: ["info@reply.example.cloud"] }, all),
    "unknown-address",
  );
  assert.equal(fetched, false);
});

test("drops mail for a signed address whose application is gone", async () => {
  const { all, stored } = deps({ findApplication: async () => null });
  assert.equal(
    await processInboundMail({ email_id: "m4", to: [replyAddressFor(ID)!] }, all),
    "unknown-application",
  );
  assert.equal(stored.length, 0);
});

test("asks the provider to retry when the mail cannot be fetched", async () => {
  const { all, stored } = deps({ fetchMail: async () => null });
  assert.equal(
    await processInboundMail({ email_id: "m5", to: [replyAddressFor(ID)!] }, all),
    "fetch-failed",
  );
  assert.equal(stored.length, 0);
});

test("finds the address in received_for when To is a list address", async () => {
  const { all, stored } = deps();
  const outcome = await processInboundMail(
    { email_id: "m6", to: ["team@example.com"], received_for: [replyAddressFor(ID)!] },
    all,
  );
  assert.equal(outcome, "stored");
  assert.equal(stored.length, 1);
});

test("reads the HTML when the mail has no text part", async () => {
  const { all, stored } = deps({
    fetchMail: async () => ({
      from: "ada@example.com",
      to: [],
      subject: "",
      text: null,
      html: "<p>Yes please</p>",
    }),
  });
  await processInboundMail({ email_id: "m7", to: [replyAddressFor(ID)!] }, all);
  assert.equal(stored[0].text, "Yes please");
  assert.equal(stored[0].subject, "(no subject)");
});
