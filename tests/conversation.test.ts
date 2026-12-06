import assert from "node:assert/strict";
import { test } from "node:test";
import { outboundAuthor, replySubject, splitBody, threadOrder, tidyBody } from "../lib/conversation";
import { draftMessage } from "../lib/message-layout";

test("a reply keeps one Re: however the earlier subject was prefixed", () => {
  assert.equal(replySubject("Application received", "Designer"), "Re: Application received");
  for (const earlier of ["Re: Hello", "RE: Re: Hello", "SV: Hello", "Sv: AW: Hello"]) {
    assert.equal(replySubject(earlier, "Designer"), "Re: Hello");
  }
  assert.equal(replySubject(undefined, "Designer"), "Your application – Designer");
  assert.equal(replySubject("Re:  ", "Designer"), "Your application – Designer");
  assert.ok(replySubject("x".repeat(400), "Designer").length <= 200);
});

test("a reply or new message starts with an empty body", () => {
  const draft = draftMessage("REPLY", {
    name: "Ada",
    jobTitle: "Designer",
    companyName: "Nordlys",
    latestSubject: "Re: Interview",
  });
  assert.deepEqual(draft, { subject: "Re: Interview", body: "" });
});

test("the thread reads oldest first without changing the input", () => {
  const items = [{ sentAt: "2026-12-05T10:00:00Z" }, { sentAt: "2026-12-04T10:00:00Z" }];
  assert.deepEqual(threadOrder(items).map((i) => i.sentAt), ["2026-12-04T10:00:00Z", "2026-12-05T10:00:00Z"]);
  assert.equal(items[0].sentAt, "2026-12-05T10:00:00Z");
});

test("the indentation of a mail made from HTML is removed", () => {
  assert.equal(tidyBody("  Talentio\n\n\n\n    Hi Ada,\n      \n\n      Thanks.  \n"), "Talentio\n\nHi Ada,\n\nThanks.");
});

test("an outbound mail says who wrote it", () => {
  assert.equal(outboundAuthor("me@a.se", "me@a.se"), "You");
  assert.equal(outboundAuthor("other@a.se", "me@a.se"), "other@a.se");
  assert.equal(outboundAuthor(null, "me@a.se"), "Automatic");
});

test("a short body is shown whole", () => {
  assert.deepEqual(splitBody("Hi,\n\nFriday works."), { start: "Hi,\n\nFriday works.", rest: "" });
});

test("a long body is cut at a line and keeps the empty line after it", () => {
  const body = ["1", "2", "3", "4", "5", "6", "", "8", "9", "10"].join("\n");
  assert.deepEqual(splitBody(body), { start: "1\n2\n3\n4\n5\n6", rest: "\n8\n9\n10" });
});

test("one long paragraph is cut after a sentence, and no words are lost", () => {
  const body = "This is one sentence of the message. ".repeat(30).trim();
  const { start, rest } = splitBody(body);
  assert.ok(start.length <= 400 && start.endsWith("message."));
  assert.ok(rest.startsWith("This is"));
  assert.equal(`${start} ${rest}`, body);
});

test("a long run without spaces is still cut", () => {
  const { start, rest } = splitBody("x".repeat(900));
  assert.equal(start.length, 400);
  assert.equal(rest.length, 500);
});
