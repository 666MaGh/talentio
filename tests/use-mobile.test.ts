import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { useIsMobile } from "../hooks/use-mobile";

function MobileStatus(): string {
  return useIsMobile() ? "mobile" : "desktop";
}

test("mobile detection renders a stable server fallback without browser APIs", () => {
  assert.equal(typeof window, "undefined");
  assert.equal(renderToString(createElement(MobileStatus)), "desktop");
});
