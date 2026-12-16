import assert from "node:assert/strict";
import test from "node:test";

import "./helpers/no-database";
import { evaluateApplication, normalizeFindings } from "../lib/ai";

test("evaluateApplication uses OpenRouter when configured", async () => {
  const originalProvider = process.env.AI_PROVIDER;
  const originalApiKey = process.env.OPENROUTER_API_KEY;
  const originalFetch = global.fetch;

  process.env.AI_PROVIDER = "openrouter";
  process.env.OPENROUTER_API_KEY = "test-key";

  const calls: Array<{ url: string; body: string }> = [];
  global.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({
      url: input.toString(),
      body: init?.body ? String(init.body) : "",
    });

    return {
      ok: true,
      json: async () => ({
        choices: [{ message: { content: JSON.stringify({ score: 82, reasoning: "Good fit", pros: ["A"], cons: ["B"] }) } }],
      }),
    } as Response;
  }) as typeof fetch;

  try {
    const result = await evaluateApplication({
      jobTitle: "Engineer",
      jobDescription: "Build software",
      requirements: [{ id: "req-1", text: "Builds software", kind: "MUST" }],
      resumeText: "Experienced engineer",
    });

    assert.equal(result.result.score, 82);
    assert.equal(calls[0]?.url, "https://openrouter.ai/api/v1/chat/completions");
    assert.match(calls[0]?.body ?? "", /"model":"openai\/gpt-4o-mini"/);
  } finally {
    global.fetch = originalFetch;
    if (originalProvider === undefined) {
      delete process.env.AI_PROVIDER;
    } else {
      process.env.AI_PROVIDER = originalProvider;
    }

    if (originalApiKey === undefined) {
      delete process.env.OPENROUTER_API_KEY;
    } else {
      process.env.OPENROUTER_API_KEY = originalApiKey;
    }
  }
});

const REQUIREMENTS = [
  { id: "r1", text: "5+ years of React", kind: "MUST" as const },
  { id: "r2", text: "Design systems", kind: "NICE" as const },
];

test("normalizes a verified quote and keeps its source", () => {
  const findings = normalizeFindings({
    requirements: REQUIREMENTS,
    raw: [
      {
        requirementId: "r1",
        outcome: "MATCHED",
        quote: "Seven years building React applications.",
        source: "CV",
      },
    ],
    resumeText: "Seven years building React applications.",
    coverLetterText: "",
  });

  assert.equal(findings[0]?.outcome, "MATCHED");
  assert.equal(findings[0]?.quote, "Seven years building React applications.");
  assert.equal(findings[0]?.source, "CV");
  assert.equal(findings[0]?.quoteVerified, true);
  // A missing finding is a gap, not an invented match.
  assert.equal(findings[1]?.outcome, "NOT_SHOWN");
  assert.equal(findings[1]?.quote, null);
});

test("a quote that is not in the source becomes an unclear risk", () => {
  const findings = normalizeFindings({
    requirements: REQUIREMENTS,
    raw: [
      {
        requirementId: "r1",
        outcome: "MATCHED",
        quote: "Led a platform team of twelve engineers.",
        source: "CV",
      },
    ],
    resumeText: "Seven years building React applications.",
    coverLetterText: "",
  });

  assert.equal(findings[0]?.outcome, "UNCLEAR");
  assert.equal(findings[0]?.quoteVerified, false);
});

test("a cover-letter quote is accepted only when a cover letter exists", () => {
  const withLetter = normalizeFindings({
    requirements: REQUIREMENTS,
    raw: [
      {
        requirementId: "r1",
        outcome: "MATCHED",
        quote: "I have spent six years shipping React.",
        source: "COVER_LETTER",
      },
    ],
    resumeText: "",
    coverLetterText: "I have spent six years shipping React.",
  });
  assert.equal(withLetter[0]?.outcome, "MATCHED");
  assert.equal(withLetter[0]?.source, "COVER_LETTER");

  const withoutLetter = normalizeFindings({
    requirements: REQUIREMENTS,
    raw: [
      {
        requirementId: "r1",
        outcome: "MATCHED",
        quote: "I have spent six years shipping React.",
        source: "COVER_LETTER",
      },
    ],
    resumeText: "Seven years building React applications.",
    coverLetterText: "",
  });
  assert.equal(withoutLetter[0]?.outcome, "NOT_SHOWN");
});
