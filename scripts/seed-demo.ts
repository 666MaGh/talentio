/**
 * Seeds the public demo organisation.
 *
 * The demo is a normal tenant: it has a slug, jobs, applications, requirements
 * and evaluations like any other. Its one member is the published demo account
 * (lib/demo-account.ts), who is an ADMIN so a visitor can walk the whole flow.
 * That account sees this organisation and no other, and every write it makes is
 * refused by middleware.ts.
 *
 * Idempotent: the tenant and its contents are seeded once, and the demo account
 * is brought back in step on every run. Safe to run on every container start.
 *
 * Run with: npx tsx scripts/seed-demo.ts
 */
import { PrismaPg } from "@prisma/adapter-pg";
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../generated/client";
import { DEMO_EMAIL, DEMO_PASSWORD } from "../lib/demo-account";

const connectionString =
  process.env.DATABASE_ADMIN_URL ??
  process.env.DATABASE_URL ??
  "postgres://talentio:talentio@localhost:5433/talentio";
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const DEMO_SLUG = "demo";

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (n: number) => new Date(Date.now() - n * DAY);

type RequirementSeed = {
  id: string;
  text: string;
  kind: "MUST" | "NICE";
  interpretation?: string;
  isCondition?: boolean;
  conditionText?: string;
};

type FindingSeed = {
  requirementId: string;
  outcome: "MATCHED" | "NOT_SHOWN" | "UNCLEAR";
  quote?: string;
  source?: "CV" | "COVER_LETTER";
};

type CandidateSeed = {
  id: string;
  name: string;
  email: string;
  stage: "NEW" | "INTERVIEW" | "OFFER" | "HIRED" | "REJECTED";
  score: number;
  reasoning: string;
  findings: FindingSeed[];
  conditionAnswers?: Record<string, boolean>;
};

type JobSeed = {
  id: string;
  slug: string;
  title: string;
  location: string;
  description: string;
  requirements: RequirementSeed[];
  candidates: CandidateSeed[];
};

const FRONTEND_REQUIREMENTS: RequirementSeed[] = [
  {
    id: "fe-r1",
    text: "5+ years of professional front-end experience",
    kind: "MUST",
    interpretation:
      "Shipped front-end features in production, not coursework or tutorials.",
  },
  {
    id: "fe-r2",
    text: "Deep knowledge of React, TypeScript and modern CSS",
    kind: "MUST",
    interpretation:
      "Can explain trade-offs and has used these in production code.",
  },
  {
    id: "fe-r3",
    text: "Experience with automated testing",
    kind: "MUST",
    interpretation: "Has written and maintained tests as part of the work.",
  },
  {
    id: "fe-r4",
    text: "Accessibility experience",
    kind: "NICE",
    interpretation: "Has worked to WCAG or similar accessibility standards.",
  },
  {
    id: "fe-r5",
    text: "Design system experience",
    kind: "NICE",
    interpretation: "Has built or maintained a shared component library.",
  },
  {
    id: "fe-r6",
    text: "Can work from our Stockholm office three days a week",
    kind: "MUST",
    isCondition: true,
    conditionText:
      "Can you work from our Stockholm office three days a week?",
  },
];

const DESIGN_REQUIREMENTS: RequirementSeed[] = [
  {
    id: "ds-r1",
    text: "4+ years of product design experience",
    kind: "MUST",
    interpretation: "Has owned design for a product area, not only screens.",
  },
  {
    id: "ds-r2",
    text: "A portfolio that shows process, not just screens",
    kind: "MUST",
    interpretation:
      "The portfolio explains research, trade-offs and what changed as a result.",
  },
  {
    id: "ds-r3",
    text: "Confidence running your own research sessions",
    kind: "MUST",
    interpretation: "Has planned and run user research without close supervision.",
  },
  {
    id: "ds-r4",
    text: "Clear written communication",
    kind: "NICE",
    interpretation: "Can explain a decision in writing to a product team.",
  },
  {
    id: "ds-r5",
    text: "Design system and design token experience",
    kind: "NICE",
    interpretation: "Has contributed to a design system or token set.",
  },
  {
    id: "ds-r6",
    text: "Comfortable working across EU time zones",
    kind: "MUST",
    isCondition: true,
    conditionText:
      "Are you comfortable working across EU time zones?",
  },
];

const DEMO_JOBS: JobSeed[] = [
  {
    id: "demo-job-frontend",
    slug: "senior-frontend-developer",
    title: "Senior Frontend Developer",
    location: "Stockholm · Hybrid",
    description: `We are looking for a Senior Frontend Developer to help us build the next generation of our product.

**What you will do**
- Build and ship features in React and TypeScript
- Own components end to end, from design review to production
- Raise the bar on accessibility and front-end performance
- Work closely with design and product in a small, autonomous team`,
    requirements: FRONTEND_REQUIREMENTS,
    candidates: [
      {
        id: "demo-cand-lena",
        name: "Lena Karlsson",
        email: "lena.karlsson@example.com",
        stage: "NEW",
        score: 56,
        reasoning:
          "Solid React experience, but only two years in production and nothing on testing or accessibility. A partial match for a senior role.",
        findings: [
          {
            requirementId: "fe-r2",
            outcome: "MATCHED",
            quote: "Two years building React and TypeScript interfaces.",
            source: "CV",
          },
          {
            requirementId: "fe-r1",
            outcome: "UNCLEAR",
            quote: "Two years of front-end work, plus a bootcamp.",
            source: "CV",
          },
        ],
        conditionAnswers: { "fe-r6": true },
      },
      {
        id: "demo-cand-tom",
        name: "Tom Wallin",
        email: "tom.wallin@example.com",
        stage: "NEW",
        score: 31,
        reasoning:
          "Mostly back-end experience. Some jQuery and a little React in a side project, with no evidence of the senior front-end work the listing asks for.",
        findings: [
          {
            requirementId: "fe-r2",
            outcome: "UNCLEAR",
            quote: "Built a small React app as a side project.",
            source: "CV",
          },
        ],
        conditionAnswers: { "fe-r6": false },
      },
      {
        id: "demo-cand-anna",
        name: "Anna Lindberg",
        email: "anna.lindberg@example.com",
        stage: "NEW",
        score: 92,
        reasoning:
          "Seven years building React applications, including two design systems used by several product teams. Strong accessibility background and a clear record of shipping TypeScript in production.",
        findings: [
          {
            requirementId: "fe-r1",
            outcome: "MATCHED",
            quote:
              "Seven years building React applications for two product teams.",
            source: "CV",
          },
          {
            requirementId: "fe-r2",
            outcome: "MATCHED",
            quote:
              "Deep TypeScript experience, including generics and type-safe API layers.",
            source: "CV",
          },
          {
            requirementId: "fe-r3",
            outcome: "MATCHED",
            quote:
              "Maintained a Jest and Playwright suite across the front-end monorepo.",
            source: "CV",
          },
          {
            requirementId: "fe-r4",
            outcome: "MATCHED",
            quote: "Led WCAG 2.2 AA audits on the customer portal.",
            source: "CV",
          },
          {
            requirementId: "fe-r5",
            outcome: "MATCHED",
            quote:
              "Built and maintained a design system used by several product teams.",
            source: "CV",
          },
        ],
        conditionAnswers: { "fe-r6": true },
      },
      {
        id: "demo-cand-erik",
        name: "Erik Sandström",
        email: "erik.sandstrom@example.com",
        stage: "NEW",
        score: 84,
        reasoning:
          "Solid frontend generalist with five years of experience and good depth in CSS architecture. Slightly lighter on testing and accessibility than the top candidate.",
        findings: [
          {
            requirementId: "fe-r1",
            outcome: "MATCHED",
            quote:
              "Five years of React and TypeScript in production teams.",
            source: "CV",
          },
          {
            requirementId: "fe-r2",
            outcome: "MATCHED",
            quote:
              "Strong CSS and layout fundamentals; comfortable owning a feature end to end.",
            source: "CV",
          },
          {
            requirementId: "fe-r3",
            outcome: "UNCLEAR",
            quote:
              "Wrote some unit tests, but testing was mostly handled by the QA team.",
            source: "CV",
          },
          {
            requirementId: "fe-r4",
            outcome: "NOT_SHOWN",
          },
          {
            requirementId: "fe-r5",
            outcome: "MATCHED",
            quote:
              "Contributed components to the shared design system at two agencies.",
            source: "CV",
          },
        ],
        conditionAnswers: { "fe-r6": true },
      },
      {
        id: "demo-cand-maria",
        name: "Maria Chen",
        email: "maria.chen@example.com",
        stage: "NEW",
        score: 78,
        reasoning:
          "Meets the core requirements, but the CV is thin on scale and on accessibility, which this role weights heavily.",
        findings: [
          {
            requirementId: "fe-r1",
            outcome: "UNCLEAR",
            quote:
              "Three years of React experience, plus a year of internship work.",
            source: "CV",
          },
          {
            requirementId: "fe-r2",
            outcome: "MATCHED",
            quote:
              "Comfortable with React, TypeScript and modern CSS in production.",
            source: "CV",
          },
          {
            requirementId: "fe-r3",
            outcome: "UNCLEAR",
            quote:
              "Some unit tests; the team relied mostly on manual QA.",
            source: "CV",
          },
          {
            requirementId: "fe-r4",
            outcome: "NOT_SHOWN",
          },
          {
            requirementId: "fe-r5",
            outcome: "NOT_SHOWN",
          },
        ],
        conditionAnswers: { "fe-r6": false },
      },
      {
        id: "demo-cand-johan",
        name: "Johan Ek",
        email: "johan.ek@example.com",
        stage: "NEW",
        score: 71,
        reasoning:
          "A capable developer whose background is mostly in agencies. Short on product experience and on the accessibility requirements listed in the role.",
        findings: [
          {
            requirementId: "fe-r1",
            outcome: "MATCHED",
            quote:
              "Six years building front ends across several agencies.",
            source: "CV",
          },
          {
            requirementId: "fe-r2",
            outcome: "MATCHED",
            quote:
              "Broad front-end toolkit: React, TypeScript, CSS and some Node.",
            source: "CV",
          },
          {
            requirementId: "fe-r3",
            outcome: "NOT_SHOWN",
          },
          {
            requirementId: "fe-r4",
            outcome: "NOT_SHOWN",
          },
          {
            requirementId: "fe-r5",
            outcome: "NOT_SHOWN",
          },
        ],
        conditionAnswers: { "fe-r6": true },
      },
    ],
  },
  {
    id: "demo-job-design",
    slug: "product-designer",
    title: "Product Designer",
    location: "Remote (EU)",
    description: `We are hiring a Product Designer to shape how our customers experience the product.

**What you will do**
- Own design for a product area, from discovery to delivery
- Run user research and turn it into decisions
- Prototype and test ideas before they are built
- Contribute to and evolve our design system`,
    requirements: DESIGN_REQUIREMENTS,
    candidates: [
      {
        id: "demo-cand-ida",
        name: "Ida Roos",
        email: "ida.roos@example.com",
        stage: "NEW",
        score: 22,
        reasoning:
          "Graphic design background with print work only. No product design, no research and no work in a team shipping software.",
        findings: [
          {
            requirementId: "ds-r4",
            outcome: "UNCLEAR",
            quote: "Presents print layouts to clients.",
            source: "CV",
          },
        ],
        conditionAnswers: { "ds-r6": true },
      },
      {
        id: "demo-cand-per",
        name: "Per Nyman",
        email: "per.nyman@example.com",
        stage: "REJECTED",
        score: 8,
        reasoning:
          "The application does not describe design work. The CV and cover letter are too thin to match any of the requirements.",
        findings: [],
        conditionAnswers: { "ds-r6": false },
      },
      {
        id: "demo-cand-sara",
        name: "Sara Ahmed",
        email: "sara.ahmed@example.com",
        stage: "OFFER",
        score: 88,
        reasoning:
          "Six years of product design with two end-to-end redesigns and a strong research practice. The portfolio shows reasoning about trade-offs rather than only visuals.",
        findings: [
          {
            requirementId: "ds-r1",
            outcome: "MATCHED",
            quote:
              "Six years of product design, including two end-to-end redesigns.",
            source: "CV",
          },
          {
            requirementId: "ds-r2",
            outcome: "MATCHED",
            quote:
              "Portfolio case studies show research, trade-offs and the final decision.",
            source: "CV",
          },
          {
            requirementId: "ds-r3",
            outcome: "MATCHED",
            quote:
              "Ran my own research sessions and turned them into design decisions.",
            source: "CV",
          },
          {
            requirementId: "ds-r4",
            outcome: "MATCHED",
            quote:
              "Clear written communication in the case studies and product docs.",
            source: "CV",
          },
          {
            requirementId: "ds-r5",
            outcome: "NOT_SHOWN",
          },
        ],
        conditionAnswers: { "ds-r6": true },
      },
      {
        id: "demo-cand-oskar",
        name: "Oskar Berg",
        email: "oskar.berg@example.com",
        stage: "REJECTED",
        score: 64,
        reasoning:
          "Visually strong portfolio, but the case studies do not show research or validation, which this role asks for explicitly.",
        findings: [
          {
            requirementId: "ds-r1",
            outcome: "MATCHED",
            quote:
              "Five years of product and visual design in agencies.",
            source: "CV",
          },
          {
            requirementId: "ds-r2",
            outcome: "UNCLEAR",
            quote:
              "The portfolio is polished, but the case studies focus on the final screens.",
            source: "CV",
          },
          {
            requirementId: "ds-r3",
            outcome: "NOT_SHOWN",
          },
          {
            requirementId: "ds-r4",
            outcome: "MATCHED",
            quote:
              "Writes clearly and presents design decisions to clients.",
            source: "CV",
          },
          {
            requirementId: "ds-r5",
            outcome: "NOT_SHOWN",
          },
        ],
        conditionAnswers: { "ds-r6": false },
      },
    ],
  },
];

function listsFor(
  findings: Array<{
    requirementId: string;
    text: string;
    kind: "MUST" | "NICE";
    outcome: "MATCHED" | "NOT_SHOWN" | "UNCLEAR";
    quote: string | null;
    source: "CV" | "COVER_LETTER" | null;
    quoteVerified: boolean;
  }>,
) {
  return {
    strengths: findings
      .filter((finding) => finding.outcome === "MATCHED")
      .map((finding) => finding.text),
    gaps: findings
      .filter((finding) => finding.outcome === "NOT_SHOWN")
      .map((finding) => finding.text),
    riskFactors: findings
      .filter((finding) => finding.outcome === "UNCLEAR")
      .map((finding) => finding.text),
  };
}

/**
 * The published demo account, as a member of the demo organisation.
 *
 * The password is rewritten on every run, so DEMO_PASSWORD is the one source of
 * truth for it and rotating the value in the environment is enough.
 */
async function ensureDemoAccount(tenantId: string) {
  const password = await bcrypt.hash(DEMO_PASSWORD, 10);
  const user = await prisma.user.upsert({
    where: { email: DEMO_EMAIL },
    update: { password },
    create: { email: DEMO_EMAIL, password, role: "ADMIN" },
    select: { id: true },
  });

  await prisma.membership.upsert({
    where: { tenantId_userId: { tenantId, userId: user.id } },
    update: { role: "ADMIN" },
    create: { tenantId, userId: user.id, role: "ADMIN" },
  });

  console.log(`✅ Demo account ready:     ${DEMO_EMAIL} (ADMIN of /t/${DEMO_SLUG})`);
}

async function main() {
  const existing = await prisma.tenant.findUnique({
    where: { slug: DEMO_SLUG },
    select: { id: true },
  });
  if (existing) {
    console.log(`─ Demo tenant already exists, skipping: /t/${DEMO_SLUG}`);
    await ensureDemoAccount(existing.id);
    return;
  }

  const tenant = await prisma.tenant.create({
    data: {
      name: "Nordlys Studio",
      slug: DEMO_SLUG,
      primaryColor: "#0D9488",
    },
    select: { id: true },
  });
  console.log(`✅ Seeded demo tenant:     Nordlys Studio (/t/${DEMO_SLUG})`);

  await ensureDemoAccount(tenant.id);

  let applicationCount = 0;

  for (const job of DEMO_JOBS) {
    await prisma.job.create({
      data: {
        id: job.id,
        tenantId: tenant.id,
        slug: job.slug,
        title: job.title,
        location: job.location,
        description: job.description,
        requirements: {
          create: job.requirements.map((requirement, index) => ({
            id: requirement.id,
            text: requirement.text,
            kind: requirement.kind,
            interpretation: requirement.interpretation ?? "",
            isCondition: requirement.isCondition ?? false,
            conditionText:
              requirement.isCondition && requirement.conditionText
                ? requirement.conditionText
                : requirement.text,
            order: index,
          })),
        },
      },
    });

    for (let index = 0; index < job.candidates.length; index++) {
      const candidate = job.candidates[index];
      const readableRequirements = job.requirements.filter(
        (requirement) => !requirement.isCondition,
      );
      const findings = readableRequirements.map((requirement) => {
        const seed = candidate.findings.find(
          (finding) => finding.requirementId === requirement.id,
        );
        const outcome = seed?.outcome ?? "NOT_SHOWN";
        return {
          requirementId: requirement.id,
          text: requirement.text,
          kind: requirement.kind,
          outcome,
          quote: outcome === "NOT_SHOWN" ? null : (seed?.quote ?? null),
          source: outcome === "NOT_SHOWN" ? null : (seed?.source ?? null),
          quoteVerified: outcome !== "NOT_SHOWN",
        };
      });
      const lists = listsFor(findings);

      await prisma.application.create({
        data: {
          id: candidate.id,
          tenantId: tenant.id,
          jobId: job.id,
          name: candidate.name,
          email: candidate.email,
          resumePath: `/demo/cv-${candidate.id}.txt`,
          resumeText: `Fictional CV for ${candidate.name}.`,
          stage: candidate.stage,
          appliedAt: daysAgo(index + 2),
          consentGiven: true,
          consentAt: daysAgo(index + 2),
          privacyPolicyVersion: "demo",
          conditionAnswers: {
            create: Object.entries(candidate.conditionAnswers ?? {}).map(
              ([requirementId, answer]) => ({ requirementId, answer }),
            ),
          },
          evaluation: {
            create: {
              tenantId: tenant.id,
              score: candidate.score,
              reasoning: candidate.reasoning,
              pros: JSON.stringify(lists.strengths),
              cons: JSON.stringify(lists.gaps),
              findings: JSON.stringify(findings),
              strengths: JSON.stringify(lists.strengths),
              gaps: JSON.stringify(lists.gaps),
              riskFactors: JSON.stringify(lists.riskFactors),
              promptSnapshot: "Demo evaluation — no real model was called.",
              provider: "mock",
              model: "demo-evaluator",
              promptHash: "",
              evaluatorVersion: "demo-2",
              redactions: "{}",
              autoDecision: false,
            },
          },
        },
      });
      applicationCount++;
    }
  }

  console.log(`✅ Seeded demo jobs:        ${DEMO_JOBS.length}`);
  console.log(`✅ Seeded demo applications: ${applicationCount}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());