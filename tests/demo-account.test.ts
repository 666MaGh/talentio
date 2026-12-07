import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEMO_EMAIL,
  demoRefusesWrite,
  isDemoAccountEmail,
} from "../lib/demo-account";

const write = (method: string, pathname: string, demo = true) =>
  demoRefusesWrite({ demo, method, pathname });

test("the demo account is known by its address, whatever the case", () => {
  assert.equal(isDemoAccountEmail(DEMO_EMAIL), true);
  assert.equal(isDemoAccountEmail(DEMO_EMAIL.toUpperCase()), true);
  assert.equal(isDemoAccountEmail("someone@example.com"), false);
  assert.equal(isDemoAccountEmail(null), false);
  assert.equal(isDemoAccountEmail(undefined), false);
});

test("a demo session reads everything", () => {
  assert.equal(write("GET", "/recruiter/all"), false);
  assert.equal(write("GET", "/demo"), false);
  assert.equal(write("HEAD", "/recruiter"), false);
  assert.equal(write("OPTIONS", "/api/tenant"), false);
});

test("a demo session changes nothing, wherever the write is aimed", () => {
  assert.equal(write("POST", "/api/tenant"), true);
  assert.equal(write("PATCH", "/api/job-listings/123"), true);
  assert.equal(write("PUT", "/api/admin/settings"), true);
  assert.equal(write("DELETE", "/api/job-listings/123"), true);
  assert.equal(write("post", "/api/recruiter/applications/1/message"), true);
});

test("nobody else is held back", () => {
  assert.equal(write("POST", "/api/tenant", false), false);
  assert.equal(write("DELETE", "/api/job-listings/123", false), false);
});

test("a demo session can still sign out, so a visitor is never trapped", () => {
  assert.equal(write("POST", "/api/auth/signout"), false);
  assert.equal(write("POST", "/api/auth/callback/credentials"), false);
});

test("starting the demo is allowed, and nothing else on that page is", () => {
  assert.equal(write("POST", "/demo/login"), false);
  assert.equal(write("POST", "/demo"), true);
});

test("a path that merely looks like the allowlist is not on it", () => {
  assert.equal(write("POST", "/api/auth-something"), true);
  assert.equal(write("POST", "/demo/loginish"), true);
  assert.equal(write("POST", "/demo/something-else"), true);
  assert.equal(write("POST", "/demo/applications"), true);
});
