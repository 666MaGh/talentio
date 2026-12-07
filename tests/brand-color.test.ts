import assert from "node:assert/strict";
import { test } from "node:test";

import { brandThemeCss, brandThemes } from "../lib/brand-color";

test("a colour too light for a white page is darkened for light mode", () => {
  const themes = brandThemes("#f5d04b");
  assert.ok(themes);
  assert.match(themes.light["--primary"], /^oklch\(50\.00% [\d.]+ [\d.]+\)$/);
  assert.equal(themes.light["--primary-foreground"], "oklch(98% 0.005 250)");
});

test("the same yellow keeps its hue when it is darkened", () => {
  const themes = brandThemes("#f5d04b");
  assert.ok(themes);
  const hue = Number(/ ([\d.]+)\)$/.exec(themes.light["--primary"])?.[1]);
  assert.ok(hue > 70 && hue < 110, `hue ${hue} is not yellow`);
});

test("a colour that reads on a white page is kept for light mode", () => {
  const themes = brandThemes("#2563eb");
  assert.ok(themes);
  assert.doesNotMatch(themes.light["--primary"], /^oklch\(50\.00%/);
});

test("a dark colour is lightened for dark mode, with dark text on it", () => {
  const themes = brandThemes("#1e3a8a");
  assert.ok(themes);
  assert.match(themes.dark["--primary"], /^oklch\(76\.00% /);
  assert.equal(themes.dark["--primary-foreground"], "oklch(17% 0.04 262)");
});

test("a colour that already reads on a dark page is kept for dark mode", () => {
  const themes = brandThemes("#f5d04b");
  assert.ok(themes);
  assert.ok(themes.dark["--primary"].startsWith("oklch(8"), themes.dark["--primary"]);
});

test("the stylesheet scopes light values and dark values to the brand element", () => {
  const css = brandThemeCss("#2563eb");
  assert.ok(css);
  assert.match(css, /^\.tenant-brand\{--primary:oklch\(/);
  assert.match(css, /\n\.dark \.tenant-brand\{--primary:oklch\(/);
});

test("a missing or unparseable colour gives no theme", () => {
  assert.equal(brandThemes(null), null);
  assert.equal(brandThemes(""), null);
  assert.equal(brandThemes("blue"), null);
  assert.equal(brandThemeCss("javascript:alert(1)"), null);
});
