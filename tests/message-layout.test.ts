import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BOOKING_PLACEHOLDER,
  draftMessage,
  fillTemplate,
  messageHtml,
  rejectionTemplate,
} from "../lib/message-layout";

const frame = {
  companyName: "Nordlys Studio",
  statusUrl: "https://app.example/status/abc",
  unsubscribeUrl: "https://app.example/api/unsubscribe?token=abc",
};

test("typed text is escaped and cannot add markup", () => {
  const html = messageHtml(frame, 'Hi <script>alert(1)</script> & "co"');
  assert.ok(!html.includes("<script>"));
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(html.includes("&amp;"));
});

test("blank lines make paragraphs and single breaks stay line breaks", () => {
  const html = messageHtml(frame, "One\nTwo\n\nThree");
  assert.equal((html.match(/<p style="font-size:15px/g) ?? []).length, 2);
  assert.ok(html.includes("One<br>Two"));
});

test("a bare link becomes an anchor without its trailing full stop", () => {
  const html = messageHtml(frame, "Book here: https://cal.example/x?a=1&b=2.");
  assert.ok(html.includes('<a href="https://cal.example/x?a=1&amp;b=2"'));
  assert.ok(html.includes("</a>."));
});

test("only http and https links are made clickable", () => {
  const html = messageHtml(frame, "javascript:alert(1) and data:text/html,x");
  assert.ok(!html.includes('<a href="javascript'));
  assert.ok(!html.includes('<a href="data'));
});

test("the interview draft carries the booking link, or a placeholder", () => {
  const vars = { name: "Anna", jobTitle: "Designer", companyName: "Nordlys" };
  const withLink = draftMessage("INTERVIEW", {
    ...vars,
    bookingUrl: "https://cal.example/anna",
  });
  assert.ok(withLink.body.includes("https://cal.example/anna"));
  assert.ok(!withLink.body.includes(BOOKING_PLACEHOLDER));
  const without = draftMessage("INTERVIEW", vars);
  assert.ok(without.body.includes(BOOKING_PLACEHOLDER));
});

test("the rejection draft never mentions a booking link", () => {
  const draft = draftMessage("REJECTION", {
    name: "Anna",
    jobTitle: "Designer",
    companyName: "Nordlys",
  });
  assert.ok(!draft.body.includes(BOOKING_PLACEHOLDER));
  assert.ok(draft.subject.includes("Designer"));
});

import { sortSlots, withProposedTimes } from "../lib/message-layout";

const base = draftMessage("INTERVIEW", {
  name: "Anna",
  jobTitle: "Designer",
  companyName: "Nordlys",
  bookingUrl: "https://cal.example/anna",
}).body;
const slotA = { date: "2026-12-08", time: "10:00", minutes: 45 };
const slotB = { date: "2026-12-07", time: "13:30", minutes: 30 };

test("offered times are written before the sign-off, earliest first", () => {
  const body = withProposedTimes(base, [slotA, slotB], "Europe/Stockholm");
  assert.ok(body.includes("Proposed times (Europe/Stockholm):"));
  assert.ok(
    body.indexOf("7 Dec 2026, 13:30–14:00") <
      body.indexOf("8 Dec 2026, 10:00–10:45"),
  );
  assert.ok(
    body.indexOf("Proposed times") < body.indexOf("If none of the times work"),
  );
});

test("changing the times replaces the block instead of stacking it", () => {
  const once = withProposedTimes(base, [slotA, slotB], "Europe/Stockholm");
  const twice = withProposedTimes(once, [slotA], "Europe/Stockholm");
  assert.equal((twice.match(/Proposed times/g) ?? []).length, 1);
  assert.ok(!twice.includes("13:30"));
  assert.ok(twice.includes("10:00–10:45"));
});

test("removing every time gives back the original text", () => {
  const once = withProposedTimes(base, [slotA], "Europe/Stockholm");
  assert.equal(withProposedTimes(once, [], "Europe/Stockholm"), base);
});

test("the same time twice is offered once", () => {
  assert.equal(sortSlots([slotA, { ...slotA, minutes: 60 }]).length, 1);
});

test("text the recruiter wrote around the block is kept", () => {
  const edited = base.replace("Kind regards,", "Warm regards,");
  const body = withProposedTimes(edited, [slotA], "Europe/Stockholm");
  assert.ok(body.includes("Warm regards,"));
  assert.ok(
    body.indexOf("Proposed times") < body.indexOf("If none of the times work"),
  );
});

test("fillTemplate fills every {name} and {job} and leaves other braces alone", () => {
  assert.equal(
    fillTemplate("Hi {name}, {job}/{job} {other}", {
      name: "Ada",
      job: "Chef",
    }),
    "Hi Ada, Chef/Chef {other}",
  );
});

test("the rejection template names each applicant once filled", () => {
  const template = rejectionTemplate("Acme");
  assert.ok(template.subject.includes("{job}"));
  assert.ok(template.body.includes("Hi {name},"));
  assert.ok(
    fillTemplate(template.body, { name: "Ada", job: "Chef" }).includes(
      "Hi Ada,",
    ),
  );
});
