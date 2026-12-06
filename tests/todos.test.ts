import assert from "node:assert/strict";
import { test } from "node:test";
import { computeTodos, type TodoSource } from "../lib/todo-rules";

const NOW = new Date("2026-12-01T12:00:00Z");
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000);

function source(over: Partial<TodoSource> & { id: string }): TodoSource {
  return {
    name: over.id,
    email: `${over.id}@example.com`,
    stage: "NEW",
    jobId: "job-1",
    jobTitle: "Chef",
    appliedAt: daysAgo(30),
    stageChangedAt: null,
    emailOptOut: false,
    sentMail: [],
    dismissed: [],
    ...over,
  };
}

const kinds = (sources: TodoSource[]) =>
  computeTodos(sources, NOW).map((todo) => `${todo.applicationId}:${todo.kind}`);

test("asks for a rejection mail only until one has been sent", () => {
  assert.deepEqual(kinds([source({ id: "a", stage: "REJECTED" })]), [
    "a:REJECTION_MAIL",
  ]);
  assert.deepEqual(
    kinds([source({ id: "a", stage: "REJECTED", sentMail: ["REJECTED"] })]),
    [],
  );
});

test("asks for an invitation when someone is in Interview with no mail sent", () => {
  const interview = { id: "a", stage: "INTERVIEW", stageChangedAt: daysAgo(1) } as const;
  assert.deepEqual(kinds([source(interview)]), ["a:INTERVIEW_MAIL"]);
  assert.deepEqual(
    kinds([source({ ...interview, sentMail: ["SHORTLISTED"] })]),
    [],
  );
});

test("flags a decision that has waited a week or more in Interview or Offer", () => {
  const mailed = { sentMail: ["SHORTLISTED"] };
  assert.deepEqual(
    kinds([
      source({ id: "a", stage: "INTERVIEW", stageChangedAt: daysAgo(6), ...mailed }),
      source({ id: "b", stage: "INTERVIEW", stageChangedAt: daysAgo(7), ...mailed }),
      source({ id: "c", stage: "OFFER", stageChangedAt: daysAgo(9), jobId: "job-2" }),
    ]),
    ["c:DECISION_DUE", "b:DECISION_DUE"],
  );
});

test("falls back to the application date when a card was never moved", () => {
  const [todo] = computeTodos(
    [source({ id: "a", stage: "REJECTED", appliedAt: daysAgo(12) })],
    NOW,
  );
  assert.equal(todo.days, 12);
});

test("closes out everyone still open on a listing once someone is hired", () => {
  assert.deepEqual(
    kinds([
      source({ id: "hired", stage: "HIRED", stageChangedAt: daysAgo(1) }),
      source({ id: "new", stage: "NEW" }),
      source({ id: "iv", stage: "INTERVIEW", stageChangedAt: daysAgo(20) }),
      source({ id: "offer", stage: "OFFER", stageChangedAt: daysAgo(20) }),
      source({ id: "done", stage: "REJECTED", sentMail: ["REJECTED"] }),
      source({ id: "other", stage: "NEW", jobId: "job-2" }),
    ]),
    ["other:REVIEW_NEW", "new:CLOSE_OUT", "iv:CLOSE_OUT", "offer:CLOSE_OUT"],
  );
});

test("does not stack other to-dos on a position that is filled", () => {
  assert.deepEqual(
    kinds([
      source({ id: "hired", stage: "HIRED" }),
      source({ id: "iv", stage: "INTERVIEW", stageChangedAt: daysAgo(30) }),
    ]),
    ["iv:CLOSE_OUT"],
  );
});

test("never asks for mail to someone who opted out, and respects dismissals", () => {
  assert.deepEqual(
    kinds([source({ id: "a", stage: "REJECTED", emailOptOut: true })]),
    [],
  );
  assert.deepEqual(
    kinds([source({ id: "a", stage: "REJECTED", dismissed: ["REJECTION_MAIL"] })]),
    [],
  );
});

test("lists close-outs before mail, and the oldest first", () => {
  assert.deepEqual(
    kinds([
      source({ id: "r2", stage: "REJECTED", stageChangedAt: daysAgo(2), jobId: "job-2" }),
      source({ id: "r1", stage: "REJECTED", stageChangedAt: daysAgo(5), jobId: "job-2" }),
      source({ id: "hired", stage: "HIRED" }),
      source({ id: "new", stage: "NEW" }),
    ]),
    ["new:CLOSE_OUT", "r1:REJECTION_MAIL", "r2:REJECTION_MAIL"],
  );
});

test("asks for a first look at anything still in New, until it is moved or dismissed", () => {
  assert.deepEqual(kinds([source({ id: "a", stage: "NEW" })]), ["a:REVIEW_NEW"]);
  assert.deepEqual(kinds([source({ id: "a", stage: "INTERVIEW", sentMail: ["SHORTLISTED"], stageChangedAt: daysAgo(1) })]), []);
  assert.deepEqual(kinds([source({ id: "a", stage: "NEW", dismissed: ["REVIEW_NEW"] })]), []);
});

test("lists new applications first, oldest first", () => {
  assert.deepEqual(
    kinds([
      source({ id: "rej", stage: "REJECTED" }),
      source({ id: "newer", stage: "NEW", appliedAt: daysAgo(1) }),
      source({ id: "older", stage: "NEW", appliedAt: daysAgo(5) }),
    ]),
    ["older:REVIEW_NEW", "newer:REVIEW_NEW", "rej:REJECTION_MAIL"],
  );
});

test("a reply nobody has read is a to-do whatever the stage, and reading it clears it", () => {
  const replied = { id: "a", stage: "INTERVIEW", stageChangedAt: daysAgo(1) } as const;
  const unread = computeTodos(
    [source({ ...replied, unreadSince: daysAgo(2) })],
    NOW,
  ).find((todo) => todo.kind === "REPLY");
  assert.ok(unread);
  assert.equal(unread.days, 2);
  assert.equal(unread.since, daysAgo(2).toISOString());
  assert.ok(!kinds([source({ ...replied, unreadSince: null })]).includes("a:REPLY"));
});

test("dismissing another to-do never hides a reply, and replies come first", () => {
  const list = kinds([
    source({ id: "new", stage: "NEW" }),
    source({ id: "talk", stage: "NEW", dismissed: ["REPLY"], unreadSince: daysAgo(1) }),
  ]);
  assert.deepEqual(list, ["talk:REPLY", "new:REVIEW_NEW", "talk:REVIEW_NEW"]);
});
