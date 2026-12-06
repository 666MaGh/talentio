import assert from "node:assert/strict";
import test from "node:test";

import { buildBookingUrl, isValidBookingUrl } from "../lib/booking";

test("only http and https links are accepted as booking links", () => {
  assert.equal(isValidBookingUrl("https://cal.example.com/team/interview"), true);
  assert.equal(isValidBookingUrl("http://localhost:3002/me/30min"), true);
  assert.equal(isValidBookingUrl("javascript:alert(1)"), false);
  assert.equal(isValidBookingUrl("cal.example.com/team"), false);
  assert.equal(isValidBookingUrl(""), false);
});

test("the applicant's name and email are added to the booking link", () => {
  const url = new URL(
    buildBookingUrl("https://cal.example.com/team/interview", {
      name: "Åsa O'Brien",
      email: "asa+jobs@example.com",
    }),
  );
  assert.equal(url.searchParams.get("name"), "Åsa O'Brien");
  assert.equal(url.searchParams.get("email"), "asa+jobs@example.com");
  assert.equal(url.pathname, "/team/interview");
});

test("an existing query string on the booking link is kept", () => {
  const url = new URL(
    buildBookingUrl("https://cal.example.com/team/interview?duration=45", {
      name: "Sam",
      email: "sam@example.com",
    }),
  );
  assert.equal(url.searchParams.get("duration"), "45");
  assert.equal(url.searchParams.get("name"), "Sam");
});
