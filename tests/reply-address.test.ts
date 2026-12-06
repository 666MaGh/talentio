import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { excerpt, htmlToText, stripQuotedReply } from "../lib/mail-text";
import {
  applicationIdFromAddress,
  findReplyTarget,
  replyAddressFor,
} from "../lib/reply-address";

const ID = "cmabc123def456ghi789jkl01";

beforeEach(() => {
  process.env.AUTH_SECRET = "test-secret";
  process.env.INBOUND_DOMAIN = "reply.example.cloud";
});

test("builds an address that reads back to the same application", () => {
  const address = replyAddressFor(ID);
  assert.ok(address);
  assert.match(address, /^r-[a-z0-9]+-[0-9a-f]{10}@reply\.example\.cloud$/);
  assert.ok(address.split("@")[0].length <= 64);
  assert.equal(applicationIdFromAddress(address), ID);
});

test("reads an address in a display-name form, in any case", () => {
  const address = replyAddressFor(ID)!;
  assert.equal(applicationIdFromAddress(`"Ada" <${address.toUpperCase()}>`), ID);
});

test("rejects a changed id, a changed signature and another domain", () => {
  const address = replyAddressFor(ID)!;
  const [local, domain] = address.split("@");
  const other = "cmzzz123def456ghi789jkl01";
  assert.equal(applicationIdFromAddress(`${local.replace(ID, other)}@${domain}`), null);
  const last = local.slice(-1) === "0" ? "1" : "0";
  assert.equal(applicationIdFromAddress(`${local.slice(0, -1)}${last}@${domain}`), null);
  assert.equal(applicationIdFromAddress(`${local}@elsewhere.example`), null);
  assert.equal(applicationIdFromAddress("someone@reply.example.cloud"), null);
});

test("another secret does not accept the address", () => {
  const address = replyAddressFor(ID)!;
  process.env.AUTH_SECRET = "a-different-secret";
  assert.equal(applicationIdFromAddress(address), null);
});

test("without INBOUND_DOMAIN there is no address", () => {
  delete process.env.INBOUND_DOMAIN;
  assert.equal(replyAddressFor(ID), null);
  assert.equal(applicationIdFromAddress("r-abc12345-0123456789@reply.example.cloud"), null);
});

test("finds the reply address among several recipients", () => {
  const address = replyAddressFor(ID)!;
  assert.deepEqual(findReplyTarget(["other@example.com", `Talentio <${address}>`]), {
    applicationId: ID,
    address,
  });
  assert.equal(findReplyTarget(["other@example.com"]), null);
});

test("cuts a quoted reply in English, Swedish and with > quoting", () => {
  assert.equal(
    stripQuotedReply("Thanks, Friday works.\n\nOn Mon, 1 Dec 2026 at 10:00, Talentio <a@b.se> wrote:\n> Hello\n> there"),
    "Thanks, Friday works.",
  );
  assert.equal(
    stripQuotedReply("Fredag funkar.\n\nDen mån 1 dec. 2026 kl. 10:00 skrev Talentio <a@b.se>:\n> Hej"),
    "Fredag funkar.",
  );
  assert.equal(stripQuotedReply("Yes.\n> quoted\nmore"), "Yes.");
  assert.equal(stripQuotedReply("Yes.\n\n-----Original Message-----\nFrom: x"), "Yes.");
});

test("cuts a Swedish quote header that starts with the date", () => {
  assert.equal(stripQuotedReply("Test\n\n2026-12-05 17:21 skrev noreply@reply.talentio.cloud:\n\n> Hej"), "Test");
  assert.equal(stripQuotedReply("Test\n\n2026-12-05 17:21 skrev noreply@reply.talentio.cloud:"), "Test");
  assert.equal(stripQuotedReply("Ja.\n\n5 dec. 2026 kl. 17:21 skrev Talentio <a@b.se>:"), "Ja.");
});

test("keeps the applicant's own sentences that contain 'skrev'", () => {
  const own = "Som jag skrev igår:\nfredag funkar.";
  assert.equal(stripQuotedReply(own), own);
});

test("keeps the whole text when it is nothing but a quote", () => {
  assert.equal(stripQuotedReply("> only a quote"), "> only a quote");
});

test("turns HTML into text and shortens an excerpt at a word", () => {
  assert.equal(htmlToText("<p>Hi &amp; hello</p><p>Bye<br>now</p>"), "Hi & hello\nBye\nnow");
  const long = "word ".repeat(200);
  const short = excerpt(long, 50);
  assert.ok(short.length <= 51 && short.endsWith("…"));
});
