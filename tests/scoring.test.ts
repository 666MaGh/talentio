import assert from "node:assert/strict";
import test from "node:test";

import {
  clampScore,
  scoreAccent,
  scoreBand,
  scoreColors,
} from "../lib/scoring";

test("the three fixed bands cover the whole range", () => {
  assert.equal(scoreBand(100).id, "strong");
  assert.equal(scoreBand(75).id, "strong");
  assert.equal(scoreBand(74).id, "partial");
  assert.equal(scoreBand(40).id, "partial");
  assert.equal(scoreBand(39).id, "low");
  assert.equal(scoreBand(0).id, "low");
});

test("scores are clamped to 0-100", () => {
  assert.equal(clampScore(-5), 0);
  assert.equal(clampScore(150), 100);
  assert.equal(clampScore(73.6), 74);
  assert.equal(clampScore(Number.NaN), 0);
});

test("score colours run from dark red at 0 to green at 100 and clamp outside", () => {
  const hue = (score: number) => Number(scoreAccent(score).match(/ ([\d.]+)\)$/)![1]);
  const lightness = (score: number) => Number(scoreAccent(score).match(/oklch\(([\d.]+)/)![1]);
  assert.equal(hue(0), 25);
  assert.equal(hue(100), 150);
  assert.ok(lightness(0) < lightness(50), "zero is the darkest");
  for (let score = 1; score <= 100; score++) {
    assert.ok(hue(score) >= hue(score - 1), `hue never turns back at ${score}`);
  }
  assert.equal(scoreAccent(-20), scoreAccent(0));
  assert.equal(scoreAccent(250), scoreAccent(100));
  assert.ok(scoreColors(80).text.includes("var(--foreground)"));
});
