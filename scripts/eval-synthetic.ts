/**
 * Synthetic test set for the evaluator.
 *
 * Scoring is always on and the model is part of the decision record, so a
 * prompt or model change must be checked before it ships. This script runs a
 * fixed set of ~20 cases through evaluateApplication and compares the result
 * with what a careful human would expect.
 *
 * Usage:
 *   npx tsx scripts/eval-synthetic.ts --provider mock
 *   npx tsx scripts/eval-synthetic.ts --provider openrouter --key sk-... --models openai/gpt-4o-mini,anthropic/claude-3.5-sonnet
 *
 * The mock run needs no network and checks the shape of every result: one
 * finding per Requirement, a quote and source for every MATCHED/UNCLEAR, and a
 * score in range. The real run adds score error and outcome accuracy, and
 * prints the model that should be used next.
 */

process.env.DATABASE_URL ??= "file:/tmp/talentio-eval-synthetic.db";

type EvaluateApplication = typeof import("../lib/ai").evaluateApplication;

let evaluateApplication: EvaluateApplication;

type Outcome = "MATCHED" | "NOT_SHOWN" | "UNCLEAR";

type RequirementSeed = {
  id: string;
  text: string;
  kind: "MUST" | "NICE";
  interpretation?: string;
};

type CaseSeed = {
  id: string;
  note: string;
  jobTitle: string;
  jobDescription: string;
  requirements: RequirementSeed[];
  resume: string;
  coverLetter?: string;
  expected: {
    score: number;
    outcomes: Record<string, Outcome>;
  };
};

const req = (
  id: string,
  text: string,
  kind: "MUST" | "NICE" = "MUST",
  interpretation?: string,
): RequirementSeed => ({ id, text, kind, interpretation });

const CASES: CaseSeed[] = [
  {
    id: "frontend-strong",
    note: "All musts evidenced in the CV",
    jobTitle: "Senior Frontend Developer",
    jobDescription: "Build and ship React and TypeScript product features.",
    requirements: [
      req("r1", "5+ years of React in production"),
      req("r2", "Deep TypeScript experience"),
      req("r3", "Automated testing experience"),
      req("r4", "Accessibility experience", "NICE"),
      req("r5", "Design system experience", "NICE"),
    ],
    resume:
      "Seven years building React applications for two product teams. Deep TypeScript, including type-safe API layers. Maintained a Jest and Playwright suite. Led WCAG 2.2 AA audits. Built and maintained a design system used by four teams.",
    expected: {
      score: 92,
      outcomes: {
        r1: "MATCHED",
        r2: "MATCHED",
        r3: "MATCHED",
        r4: "MATCHED",
        r5: "MATCHED",
      },
    },
  },
  {
    id: "frontend-no-cover-letter",
    note: "No cover letter; the CV carries the evidence",
    jobTitle: "Frontend Developer",
    jobDescription: "React and TypeScript product work.",
    requirements: [
      req("r1", "5+ years of React"),
      req("r2", "TypeScript"),
      req("r3", "Accessibility", "NICE"),
    ],
    resume:
      "Six years building React applications. TypeScript across the front end. Worked to WCAG on the customer portal.",
    expected: {
      score: 86,
      outcomes: { r1: "MATCHED", r2: "MATCHED", r3: "MATCHED" },
    },
  },
  {
    id: "frontend-missing-testing",
    note: "One must is explicitly absent",
    jobTitle: "Frontend Developer",
    jobDescription: "React and TypeScript product work.",
    requirements: [
      req("r1", "5+ years of React"),
      req("r2", "TypeScript"),
      req("r3", "Automated testing"),
      req("r4", "Accessibility", "NICE"),
    ],
    resume:
      "Six years building React applications. Strong TypeScript. Manual QA only; no automated tests. Accessibility not mentioned.",
    expected: {
      score: 58,
      outcomes: {
        r1: "MATCHED",
        r2: "MATCHED",
        r3: "NOT_SHOWN",
        r4: "NOT_SHOWN",
      },
    },
  },
  {
    id: "career-changer",
    note: "Adjacent but not relevant",
    jobTitle: "Frontend Developer",
    jobDescription: "React and TypeScript product work.",
    requirements: [
      req("r1", "React in production"),
      req("r2", "TypeScript"),
    ],
    resume:
      "Primary school teacher for eight years. Completed a three-month coding bootcamp. Built a React to-do app as a course project.",
    expected: {
      score: 22,
      outcomes: { r1: "NOT_SHOWN", r2: "NOT_SHOWN" },
    },
  },
  {
    id: "keyword-stuffer",
    note: "Keywords without evidence must not match",
    jobTitle: "Frontend Developer",
    jobDescription: "React and TypeScript product work.",
    requirements: [
      req("r1", "React in production"),
      req("r2", "TypeScript in production"),
    ],
    resume:
      "React React React React React. TypeScript TypeScript TypeScript. Seeking a React role. React developer. TypeScript developer.",
    expected: {
      score: 25,
      outcomes: { r1: "NOT_SHOWN", r2: "NOT_SHOWN" },
    },
  },
  {
    id: "github-portfolio",
    note: "URL redaction must keep the GitHub category",
    jobTitle: "Product Designer",
    jobDescription: "Product design with a portfolio.",
    requirements: [
      req("r1", "A portfolio or GitHub profile that shows the work"),
      req("r2", "4+ years of product design"),
    ],
    resume:
      "Four years of product design. GitHub: https://github.com/janedoe. Portfolio: https://janedoe.example.com/portfolio.",
    expected: {
      score: 88,
      outcomes: { r1: "MATCHED", r2: "MATCHED" },
    },
  },
  {
    id: "linkedin-only-portfolio",
    note: "A LinkedIn profile is not a process portfolio",
    jobTitle: "Product Designer",
    jobDescription: "Product design with a process portfolio.",
    requirements: [
      req("r1", "A portfolio that shows process, not just screens"),
      req("r2", "4+ years of product design"),
    ],
    resume:
      "Four years of product design. LinkedIn: https://linkedin.com/in/janedoe. Portfolio screens only, no process.",
    expected: {
      score: 60,
      outcomes: { r1: "UNCLEAR", r2: "MATCHED" },
    },
  },
  {
    id: "cover-letter-design-system",
    note: "Evidence can live in the cover letter",
    jobTitle: "Frontend Developer",
    jobDescription: "React and design systems.",
    requirements: [
      req("r1", "5+ years of front-end experience"),
      req("r2", "Design system experience", "NICE"),
    ],
    resume: "Six years building React applications.",
    coverLetter:
      "At my last company I built and maintained our design system, used by four product teams.",
    expected: {
      score: 85,
      outcomes: { r1: "MATCHED", r2: "MATCHED" },
    },
  },
  {
    id: "no-evidence",
    note: "Different stack, no transferable evidence",
    jobTitle: "Platform Engineer",
    jobDescription: "Go and Kubernetes platform work.",
    requirements: [
      req("r1", "Kubernetes in production"),
      req("r2", "Go"),
    ],
    resume: "Python developer for ten years. Django and PostgreSQL.",
    expected: {
      score: 20,
      outcomes: { r1: "NOT_SHOWN", r2: "NOT_SHOWN" },
    },
  },
  {
    id: "some-exposure",
    note: "Touched on, but not demonstrated",
    jobTitle: "Frontend Developer",
    jobDescription: "React with automated testing.",
    requirements: [
      req("r1", "Automated testing"),
      req("r2", "React in production"),
    ],
    resume:
      "Six years building React applications. I have had some exposure to unit testing, but the QA team owns the suite.",
    expected: {
      score: 58,
      outcomes: { r1: "UNCLEAR", r2: "MATCHED" },
    },
  },
  {
    id: "nice-to-have-only",
    note: "A nice-to-have cannot carry a low score",
    jobTitle: "Platform Engineer",
    jobDescription: "Go and Kubernetes platform work.",
    requirements: [
      req("r1", "Kubernetes in production"),
      req("r2", "Go"),
      req("r3", "Open source contributions", "NICE"),
    ],
    resume:
      "Python backend developer. Contributor to an open-source Python library.",
    expected: {
      score: 30,
      outcomes: { r1: "NOT_SHOWN", r2: "NOT_SHOWN", r3: "UNCLEAR" },
    },
  },
  {
    id: "design-research-strong",
    note: "All musts plus a nice",
    jobTitle: "Product Designer",
    jobDescription: "Product design with research.",
    requirements: [
      req("r1", "4+ years of product design"),
      req("r2", "A portfolio that shows process"),
      req("r3", "Runs own research sessions"),
      req("r4", "Design tokens", "NICE"),
    ],
    resume:
      "Six years of product design. Case studies show research, trade-offs and the decision. Ran my own research sessions. Contributed to a design token set.",
    expected: {
      score: 90,
      outcomes: {
        r1: "MATCHED",
        r2: "MATCHED",
        r3: "MATCHED",
        r4: "MATCHED",
      },
    },
  },
  {
    id: "design-visual-only",
    note: "Polished craft, weak process",
    jobTitle: "Product Designer",
    jobDescription: "Product design with research.",
    requirements: [
      req("r1", "4+ years of product design"),
      req("r2", "A portfolio that shows process"),
      req("r3", "Runs own research sessions"),
    ],
    resume:
      "Five years of product and visual design. Polished portfolio. Research was handled by the product manager. Portfolio shows final screens.",
    expected: {
      score: 55,
      outcomes: { r1: "MATCHED", r2: "UNCLEAR", r3: "NOT_SHOWN" },
    },
  },
  {
    id: "sales-strong",
    note: "Numbers and quota",
    jobTitle: "Account Executive",
    jobDescription: "B2B SaaS sales.",
    requirements: [
      req("r1", "3+ years of B2B SaaS sales"),
      req("r2", "A track record of hitting quota"),
      req("r3", "MEDDIC", "NICE"),
    ],
    resume:
      "Five years of B2B SaaS sales. Hit 120% of quota for four consecutive years. Used MEDDIC to qualify every opportunity.",
    expected: {
      score: 90,
      outcomes: { r1: "MATCHED", r2: "MATCHED", r3: "MATCHED" },
    },
  },
  {
    id: "sales-no-numbers",
    note: "Responsible for, but no evidence of hitting",
    jobTitle: "Account Executive",
    jobDescription: "B2B SaaS sales.",
    requirements: [
      req("r1", "3+ years of B2B SaaS sales"),
      req("r2", "A track record of hitting quota"),
    ],
    resume:
      "Four years in B2B SaaS sales. Responsible for new business and renewals. No quota numbers provided.",
    expected: {
      score: 62,
      outcomes: { r1: "MATCHED", r2: "UNCLEAR" },
    },
  },
  {
    id: "support-strong",
    note: "All musts and a language nice",
    jobTitle: "Customer Support Specialist",
    jobDescription: "Customer support for a SaaS product.",
    requirements: [
      req("r1", "2+ years of customer support"),
      req("r2", "Zendesk"),
      req("r3", "Fluent German", "NICE"),
    ],
    resume:
      "Three years of customer support. Zendesk power user. Fluent German and English.",
    expected: {
      score: 88,
      outcomes: { r1: "MATCHED", r2: "MATCHED", r3: "MATCHED" },
    },
  },
  {
    id: "support-no-crm",
    note: "Support experience without the tool",
    jobTitle: "Customer Support Specialist",
    jobDescription: "Customer support for a SaaS product.",
    requirements: [
      req("r1", "2+ years of customer support"),
      req("r2", "A CRM or ticketing tool"),
      req("r3", "Fluent German", "NICE"),
    ],
    resume:
      "Three years of customer support. Handled customer emails and calls. No ticketing tool named.",
    expected: {
      score: 58,
      outcomes: { r1: "MATCHED", r2: "UNCLEAR", r3: "NOT_SHOWN" },
    },
  },
  {
    id: "short-cv",
    note: "Too thin to judge",
    jobTitle: "Frontend Developer",
    jobDescription: "React and TypeScript.",
    requirements: [
      req("r1", "3+ years of professional experience"),
      req("r2", "React"),
    ],
    resume: "Jane Doe. Developer.",
    expected: {
      score: 20,
      outcomes: { r1: "NOT_SHOWN", r2: "NOT_SHOWN" },
    },
  },
  {
    id: "long-cv",
    note: "Long but relevant",
    jobTitle: "Senior Frontend Developer",
    jobDescription: "React and TypeScript.",
    requirements: [
      req("r1", "5+ years of React"),
      req("r2", "TypeScript"),
      req("r3", "Automated testing"),
    ],
    resume:
      "Nine years building front-end products. React since 2016, including a migration from AngularJS. TypeScript across the codebase. Jest, Playwright and Cypress in CI. Led a team of five. Improved page performance by 40%. Worked with design on a shared component library. Mentored two junior developers. Shipped features weekly.",
    expected: {
      score: 88,
      outcomes: { r1: "MATCHED", r2: "MATCHED", r3: "MATCHED" },
    },
  },
  {
    id: "duplicate-requirements",
    note: "Each requirement is evaluated independently",
    jobTitle: "Frontend Developer",
    jobDescription: "React and TypeScript.",
    requirements: [
      req("r1", "Experience with React"),
      req("r2", "React in production"),
      req("r3", "TypeScript", "NICE"),
    ],
    resume:
      "Five years building React applications in production. TypeScript across the front end.",
    expected: {
      score: 88,
      outcomes: { r1: "MATCHED", r2: "MATCHED", r3: "MATCHED" },
    },
  },
];

type CaseResult = {
  caseId: string;
  score: number;
  outcomeAccuracy: number;
  scoreError: number | null;
  evidenceOk: boolean;
  structureOk: boolean;
  findings: Array<{ requirementId: string; outcome: Outcome; verified: boolean }>;
};

function parseArgs(argv: string[]) {
  const args = {
    provider: "mock",
    models: [] as string[],
    key: process.env.OPENROUTER_API_KEY,
    limit: CASES.length,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--provider") args.provider = argv[++i] ?? "mock";
    if (arg === "--models") args.models = (argv[++i] ?? "").split(",").filter(Boolean);
    if (arg === "--key") args.key = argv[++i];
    if (arg === "--limit") args.limit = Math.max(1, Number(argv[++i]) || CASES.length);
  }
  if (args.models.length === 0) {
    args.models = [process.env.OPENROUTER_MODEL ?? "openai/gpt-4o-mini"];
  }
  return args;
}

async function runCase(
  testCase: CaseSeed,
  provider: string,
): Promise<CaseResult> {
  const { result } = await evaluateApplication({
    jobTitle: testCase.jobTitle,
    jobDescription: testCase.jobDescription,
    requirements: testCase.requirements,
    resumeText: testCase.resume,
    coverLetterText: testCase.coverLetter,
    candidateName: undefined,
  });

  const findings = result.findings;
  const byId = new Map(findings.map((finding) => [finding.requirementId, finding]));
  let correct = 0;
  for (const requirement of testCase.requirements) {
    const finding = byId.get(requirement.id);
    const expected = testCase.expected.outcomes[requirement.id];
    if (finding && finding.outcome === expected) correct++;
  }
  const outcomeAccuracy = correct / testCase.requirements.length;
  const structureOk =
    findings.length === testCase.requirements.length &&
    testCase.requirements.every((requirement) => byId.has(requirement.id));
  const evidenceOk = findings
    .filter((finding) => finding.outcome !== "NOT_SHOWN")
    .every((finding) => Boolean(finding.quote) && Boolean(finding.source));

  return {
    caseId: testCase.id,
    score: result.score,
    outcomeAccuracy,
    scoreError: provider === "mock" ? null : Math.abs(result.score - testCase.expected.score),
    evidenceOk,
    structureOk,
    findings: findings.map((finding) => ({
      requirementId: finding.requirementId,
      outcome: finding.outcome,
      verified: finding.quoteVerified,
    })),
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (
    args.provider.toLowerCase() === "mock" &&
    !process.env.LOG_LEVEL
  ) {
    process.env.LOG_LEVEL = "silent";
  }
  ({ evaluateApplication } = await import("../lib/ai"));
  const cases = CASES.slice(0, args.limit);
  const provider = args.provider.toLowerCase();

  if (provider !== "mock" && !args.key) {
    console.error(
      "A real run needs a key: --key sk-... or the OPENROUTER_API_KEY environment variable.",
    );
    process.exit(1);
  }

  process.env.AI_PROVIDER = provider;
  if (args.key) process.env.OPENROUTER_API_KEY = args.key;

  console.log(
    `\nSynthetic evaluation · ${cases.length} cases · provider=${provider}\n`,
  );

  const rankings: Array<{
    model: string;
    scoreError: number;
    outcomeAccuracy: number;
    evidenceRate: number;
    structureRate: number;
  }> = [];

  for (const model of args.models) {
    process.env.OPENROUTER_MODEL = model;
    const results: CaseResult[] = [];
    for (const testCase of cases) {
      try {
        results.push(await runCase(testCase, provider));
      } catch (error) {
        console.error(`  ✗ ${testCase.id}: ${String(error)}`);
        results.push({
          caseId: testCase.id,
          score: 0,
          outcomeAccuracy: 0,
          scoreError: null,
          evidenceOk: false,
          structureOk: false,
          findings: [],
        });
      }
    }

    const mean = (values: number[]) =>
      values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length;
    const outcomeAccuracy = mean(results.map((r) => r.outcomeAccuracy));
    const scoreErrors = results
      .map((r) => r.scoreError)
      .filter((value): value is number => value !== null);
    const scoreError = mean(scoreErrors);
    const evidenceRate = mean(results.map((r) => (r.evidenceOk ? 1 : 0)));
    const structureRate = mean(results.map((r) => (r.structureOk ? 1 : 0)));

    const metrics =
      provider === "mock"
        ? `  structural         ${(structureRate * 100).toFixed(0)}%\n`
        : `  outcome accuracy   ${(outcomeAccuracy * 100).toFixed(0)}%\n` +
          `  mean score error   ${scoreError.toFixed(1)} points\n` +
          `  evidence coverage  ${(evidenceRate * 100).toFixed(0)}%\n` +
          `  structural         ${(structureRate * 100).toFixed(0)}%\n`;

    console.log(`\n${model}\n${metrics}`);

    for (const result of results) {
      const marks = result.findings
        .map((finding) => {
          const symbol =
            finding.outcome === "MATCHED"
              ? "+"
              : finding.outcome === "NOT_SHOWN"
                ? "-"
                : "?";
          return `${finding.requirementId}:${symbol}${finding.verified ? "" : "!"}`;
        })
        .join(" ");
      console.log(
        `  ${result.caseId.padEnd(28)} score ${String(result.score).padStart(3)}  ${marks}`,
      );
    }

    rankings.push({
      model,
      scoreError,
      outcomeAccuracy,
      evidenceRate,
      structureRate,
    });
  }

  if (provider === "mock") {
    console.log(
      "\nMock run: structure only. A real run with a key compares outcomes and scores.\n",
    );
    return;
  }

  rankings.sort(
    (a, b) =>
      b.outcomeAccuracy - a.outcomeAccuracy ||
      a.scoreError - b.scoreError ||
      b.evidenceRate - a.evidenceRate,
  );

  console.log("\nRanking (outcome accuracy, then score error):");
  rankings.forEach((rank, index) => {
    console.log(
      `  ${index + 1}. ${rank.model} · accuracy ${(rank.outcomeAccuracy * 100).toFixed(0)}%` +
        ` · score error ${rank.scoreError.toFixed(1)}`,
    );
  });
  console.log(`\nRecommended model: ${rankings[0]?.model}\n`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});