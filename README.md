

<img src="public/logo.png" alt="Talentio Logo" width="100" />

# Talentio — AI-Powered Recruitment Platform

[![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js)](https://nextjs.org)
[![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma)](https://prisma.io)
[![Self-Hosted](https://img.shields.io/badge/Self--Hosted-Yes-1f7a1f)](#docker)
[![Open Source](https://img.shields.io/badge/Open%20Source-MIT-blue)](LICENSE)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://typescriptlang.org)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-talentio.cloud/demo-6366f1)](https://talentio.cloud/demo)

> **[Live Demo →](https://talentio.cloud/demo)**

Talentio is an open source, self-hosted recruitment platform that automates applicant screening using AI.

Recruiters publish jobs, applicants apply with a CV, and a durable pipeline scores and ranks applications to speed up hiring decisions while keeping humans in control.

Use Talentio if you need:
- Full ownership of applicant data and infrastructure
- A modern ATS-like workflow without SaaS lock-in
- A hackable TypeScript codebase for custom hiring logic

## Why Talentio

- **Self-host first**: run the full stack with Docker (`app` + `inngest`) on your own infrastructure
- **Open source MIT**: fork, extend, and ship your own recruiting workflow
- **Privacy-aware by default**: protected file serving, consent capture, and configurable retention policy
- **Production-ready primitives**: auth, owner/recruiter UX, API docs, background jobs, and observability

---

## Screenshots

### Public jobs home

![Public jobs home](public/screenShots/public-home-page.webp)

### Job listing page

![Job listing page](public/screenShots/listing-page.webp)

### Recruiter dashboard

![Recruiter dashboard](public/screenShots/recruiter-dashboard.webp)

### Add listing form

![Add listing form](public/screenShots/add-listing-form.webp)

### Recruiter applications page

![Recruiter applications page](public/screenShots/recruiter-applications-page.webp)

---

## Features

- **AI scoring from Requirement pills** — every Job has Must have / Nice to have Requirements with an editable interpretation. Each Application gets a score, and every requirement gets one outcome (Matched, Not shown, Unclear) with a verbatim quote and its source. Pluggable provider: `mock` (default), OpenAI, OpenRouter, or local Ollama. The score informs a recruiter; it never moves an application
- **Conditions** — Requirements that cannot be read from a CV (work authorisation, travel, start date) are asked as Yes/No questions in the application form and shown to the recruiter
- **Three fixed score bands** — Strong match (75–100), Partial match (40–74), Low match (0–39). No per-Job threshold or free-text prompt
- **Review without AI** — an Applicant can ask for a review by a person from their status page; the AI score is hidden and any stored evaluation is removed
- **Durable evaluation pipeline** — powered by [Inngest](https://inngest.com) (self-hostable); falls back to direct in-process execution when Inngest is not configured
- **Structured failure logging** — AI provider/API failures, JSON parsing errors, and pipeline step failures are logged with application/step/provider context for faster debugging
- **Board and stages** — every job has a Board with New, Interview, Offer and Hired, plus Rejected. Recruiters drag applications between columns or use the menu on a card
- **Screening questions** — per-job `SINGLE` (radio) and `MULTIPLE` (checkbox) questions shown to applicants as a second apply-form step; answers stored and displayed alongside AI reasoning
- **Email templates** — all application email subjects and HTML bodies are stored in the database and editable from Company settings; every sent email is logged with its Resend delivery ID
- **Recruiter dashboard** — a Board per job with AI reasoning and screening-question answers, plus an all-applications table
- **Company settings** — the owner sets the company name, logo and accent colour, and manages the team, data retention and email templates. The owner can also work as a recruiter; the role is a permission, not a separate mode
- **Automated data purge** — Inngest cron job deletes application records and uploaded documents that exceed the configured retention window
- **Human oversight** — the AI never moves, rejects or shortlists an application. Only a recruiter changes a Stage, and a Stage change sends no email
- **Identity redaction** — name, email, phone, date of birth and declared personal attributes are stripped from CV and cover-letter text before it reaches any AI provider. URLs are replaced by category (`[GITHUB URL]`, `[PORTFOLIO URL]`, `[LINKEDIN URL]`, `[URL]`) so a portfolio or GitHub pill can still match without the identity-bearing path
- **Traceable decisions** — every evaluation records the provider, exact model, prompt hash and evaluator version, so a score can still be explained after the model behind it is retired
- **Privacy defaults** — strictly necessary cookies only, configurable auto-deletion of application data, privacy policy included
- **Secure file handling** — CVs and cover letters (PDF or DOCX) are stored outside the web root (`private/uploads/`), served only to authenticated users via a protected API route
- **Job slugs** — human-readable URLs for every job listing (e.g. `/jobs/ux-ui-designer`)
- **Swagger UI** — full API documentation at `/api-docs`
- **Docker-ready** — single `docker-compose up` to run the app + Inngest together

---

## How It Works

```
Applicant submits application (name, email, phone, PDF/DOCX CV, cover letter)
  └─ Step 1: details, CV, optional cover letter (upload or typed)
  └─ Step 2 (if the job has conditions or screening questions): answer
     Conditions as Yes/No and SINGLE/MULTIPLE questions
  └─ Documents stored in private/uploads/ (UUID filename, max 5 MB)
  └─ Answers validated (IDOR-protected: all IDs must belong to the job)
  └─ DB record created  →  stage: NEW

Inngest pipeline triggers (or direct fallback in dev)
  └─ Text extracted (unpdf for PDF, mammoth for DOCX)
  └─ Direct identifiers redacted from the CV and cover letter (lib/redact.ts)
  └─ AI scores the redacted text against the Job's Requirements
  └─ One finding per Requirement: Matched / Not shown / Unclear, with a
     verbatim quote and its source (CV or cover letter)
  └─ Provenance saved: provider, model, promptHash, evaluatorVersion
  └─ The Application keeps its Stage: a score never moves it
     Email subject/body loaded from admin-editable EmailTemplate table

Recruiter works the Board (per-job applications page)
  └─ Drag a card to another column, or pick a Stage from the card's menu
  └─ PATCH /api/recruiter/applications/[id]  →  stage updated
  └─ No email is sent by a Stage change
  └─ An Application with no evaluation can be scored later with "Score now"

Inngest cron (daily at 02:00 UTC)
  └─ Reads RETENTION_DAYS from admin settings
  └─ Deletes applications + uploaded documents older than the window
```

### Scoring

Every Application is scored against the Job's Requirements. Each Requirement is
a pill marked **Must have** or **Nice to have**, with an editable interpretation
of what counts as evidence. The model returns one finding per Requirement:

| Outcome | Meaning | Where it is shown |
|---|---|---|
| `MATCHED` | The materials show the requirement, with a verbatim quote | Strengths |
| `NOT_SHOWN` | The materials do not show it at all | Gaps |
| `UNCLEAR` | The materials touch on it but a recruiter cannot tell | Risk factors |

Each item appears in exactly one list. The score is clamped to 0–100 and mapped
to three fixed bands: **Strong match** (75–100), **Partial match** (40–74) and
**Low match** (0–39). There is no per-Job threshold and no free-text prompt.

An Application that cannot be scored — the CV text could not be read, or the
provider failed — is shown as **Not scored** and can be scored later from the
Board or the all-applications table. An Applicant can ask for a review by a
person instead of an AI assessment; the score is then hidden and no evaluation
is kept.

See [Compliance](#compliance).

The evaluator ships with a synthetic test set of 20 cases in
`scripts/eval-synthetic.ts`. Run `npm run eval:synthetic -- --provider mock` for
a structural check (one finding per Requirement, a quote and source for every
non-gap), or pass a real key and `--models a,b,c` to compare models before
bumping `EVALUATOR_VERSION`.

> The score is a reading-order suggestion, not a measurement. It is uncalibrated and not comparable across models or prompt versions. See [`docs/compliance/accuracy-and-limitations.md`](docs/compliance/accuracy-and-limitations.md).

---

## Tech Stack

| Concern | Technology |
|---|---|
| Framework | Next.js 15 (App Router) |
| Database | SQLite via **Prisma 7** + `better-sqlite3` |
| Auth | **NextAuth v5** — credentials (email + bcrypt password) |
| AI Pipeline | **Inngest** (durable functions + cron) |
| AI Providers | Mock · OpenAI · OpenRouter · Ollama |
| PDF Extraction | **unpdf** |
| Validation | **Zod** |
| Logging | **Pino** (structured JSON; pretty-printed in dev) + step-level AI/pipeline error context |
| UI Components | **shadcn/ui** + Tailwind CSS v4 + Phosphor Icons |
| Rich Text | **Tiptap** |
| API Docs | **Swagger UI** |

---

## Getting Started

### Deploy with Docker (recommended)

Run the setup script — it downloads all files, generates secrets, prompts for your admin credentials, and starts everything:

```bash
curl -fsSL https://raw.githubusercontent.com/Behnoudmst/vekt/main/setup.sh | bash
```

Requires: `docker` (with Compose v2) and `openssl`.

Once complete, open [http://localhost:3000](http://localhost:3000).

#### Manual setup (optional)

If you prefer not to pipe to bash:

```bash
curl -O https://raw.githubusercontent.com/Behnoudmst/vekt/main/docker-compose.yml
curl -O https://raw.githubusercontent.com/Behnoudmst/vekt/main/.env.example
mv .env.example .env
# Edit .env — set AUTH_SECRET, INNGEST_EVENT_KEY, INNGEST_SIGNING_KEY, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD
docker compose up -d
```

### Local development

#### Prerequisites

- Node.js 20+
- pnpm 10+

```bash
git clone https://github.com/Behnoudmst/vekt.git
cd vekt
pnpm install
cp .env.example .env
pnpm run db:migrate
pnpm run db:seed
pnpm run dev
```

See [`.env.example`](.env.example) for all available options.

> Inngest is **not required** in development. When `INNGEST_EVENT_KEY` is blank the evaluation pipeline runs directly in-process. Note: the data-retention cron only runs when Inngest is active.

#### Build from source with Docker

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
```

---

## AI Providers

Set `AI_PROVIDER` in `.env`:

| Value | Description | Required env vars |
|---|---|---|
| `mock` (default) | Random deterministic scores — no external calls | — |
| `openai` | GPT-4o via OpenAI API | `OPENAI_API_KEY` |
| `openrouter` | Models via OpenRouter API | `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` |
| `ollama` | Local model via Ollama | `OLLAMA_BASE_URL`, `OLLAMA_MODEL` |

---

## Inngest

Inngest powers three background jobs:

| Function | Trigger | Description |
|---|---|---|
| `analyze-application` | `talentio/application.created` event | AI evaluation pipeline |
| `purge-expired-applications` | Cron — daily 02:00 UTC | Deletes applications + uploaded documents past `RETENTION_DAYS` |

### Self-hosted (Docker — recommended)

The included `docker-compose.yml` runs an Inngest container alongside the app. No external account needed.

Before starting Docker, set these required secrets in your shell or `.env` file:

```env
AUTH_SECRET=generate-a-random-32+-char-secret
INNGEST_EVENT_KEY=generate-a-random-event-key
INNGEST_SIGNING_KEY=generate-a-random-hex-signing-key
```

If you want the container to seed the database on first boot, also set:

```env
SEED_ON_START=true
SEED_ADMIN_EMAIL=admin@example.com
SEED_ADMIN_PASSWORD=change-me-to-a-long-random-password
```

```bash
docker-compose up --build
```

### Inngest Cloud (optional)

Sign up at [inngest.com](https://inngest.com), create an app, and set `INNGEST_EVENT_KEY` + `INNGEST_SIGNING_KEY` from the dashboard. Remove `INNGEST_BASE_URL` (or leave it unset) to point the SDK at Inngest Cloud.

### Local dev without Docker

```bash
npx inngest-cli@latest dev
```

The dev server auto-discovers the handler at `http://localhost:3000/api/inngest`.

---

## Docker

The pre-built image (`ghcr.io/behnoudmst/vekt:latest`) is published automatically on each GitHub release. To start:

```bash
docker compose up -d
```

The compose file starts two services:

- **`inngest`** — self-hosted Inngest server on port `8288`
- **`app`** — Next.js application on port `3000`

Persistent volumes:
- `db-data` → SQLite database
- `uploads` → Application CVs and cover letters (`private/uploads/`)

To build from source instead of pulling the published image:

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
```

---

## Routes

| Route | Access | Description |
|---|---|---|
| `/` | Public | Home page — active job listings |
| `/jobs/[slug]` | Public | Job detail + application form |
| `/status/[id]` | Public | Application status tracker |
| `/privacy` | Public | GDPR privacy policy |
| `/login` | Public | Login for recruiters and the platform superadmin |
| `/recruiter` | Recruiter | Job listings dashboard |
| `/recruiter/jobs/[jobId]` | Recruiter | All applications for a job, on a Board by Stage |
| `/recruiter/all` | Recruiter | All applications across all jobs |
| `/admin` | Owner | Company settings — branding, team, data retention and email templates |
| `/admin/platform` | Superadmin | OpenRouter key, pricing and per-tenant caps |
| `/api-docs` | Public | Swagger UI — full API reference |

---

## API Endpoints

| Method | Route | Auth | Description |
|---|---|---|---|
| `POST` | `/api/candidates` | — | Submit application (multipart/form-data, PDF/DOCX, max 5 MB) |
| `GET` | `/api/candidates` | ✅ | List all applications |
| `GET` | `/api/uploads/[filename]` | ✅ | Serve an uploaded CV or cover letter |
| `GET` | `/api/job-listings` | — | List all active job listings |
| `POST` | `/api/job-listings` | ✅ | Create a job listing with optional Requirements (slug auto-generated) |
| `PATCH` | `/api/job-listings/[id]` | ✅ | Update a job listing |
| `DELETE` | `/api/job-listings/[id]` | ✅ | Delete a job listing |
| `GET` | `/api/recruiter/queue` | ✅ | Applications in New, highest score first |
| `PATCH` | `/api/recruiter/applications/[id]` | ✅ | Move an application to a Stage |
| `POST` | `/api/recruiter/applications/[id]/score` | ✅ | Score an Application now (retry a Not scored) |
| `POST` | `/api/status/review` | Status token | Ask for a review without AI |
| `GET` | `/api/admin/settings` | ✅ Admin | Read tenant settings (`RETENTION_DAYS`) |
| `PUT` | `/api/admin/settings` | ✅ Admin | Update tenant settings |
| `GET` | `/api/admin/users` | ✅ Admin | List recruiter accounts |
| `POST` | `/api/admin/users` | ✅ Admin | Create recruiter account |
| `DELETE` | `/api/admin/users/[id]` | ✅ Admin | Delete recruiter account |
| `GET` | `/api/admin/email-templates` | ✅ Admin | Fetch all email templates |
| `PUT` | `/api/admin/email-templates/[type]` | ✅ Admin | Update an email template |
| `GET` | `/api/job-listings/[id]/questions` | — | Fetch screening questions for a job |
| `PUT` | `/api/job-listings/[id]/questions` | ✅ | Replace screening questions for a job |
| `PUT` | `/api/job-listings/[id]/requirements` | ✅ | Replace Requirement pills for a job |
| `GET` | `/api/swagger` | — | OpenAPI 3.0 JSON spec |

---

## Application stages

```
NEW → INTERVIEW → OFFER → HIRED
  ↘ REJECTED
```

Every application starts in **New**. Only a recruiter moves it between stages,
on the Board or from the all-applications table. The AI score never changes a
stage, and a stage change never sends an email.

---

## Observability

- AI evaluation logs include provider-level failure context (status code, model, and safely truncated response snippets) for OpenAI and Ollama requests.
- AI response validation logs malformed or non-JSON payloads before surfacing errors.
- Inngest pipeline logs include candidate-aware step failure context (for example: `ai-evaluate`, `save-evaluation`, `schedule-evaluation-email`).
- Direct fallback evaluation mode logs top-level pipeline failures with candidate context.

---

## Scripts

| Command | Description |
|---|---|
| `pnpm run dev` | Start dev server with hot reload |
| `pnpm run build` | Production build |
| `pnpm run db:migrate` | Run Prisma migrations |
| `pnpm run db:seed` | Seed admin + recruiter accounts |
| `pnpm run db:generate` | Regenerate Prisma client after schema changes |

---

## Compliance

Screening CVs for employment is an **Annex III high-risk use** under the EU AI
Act. The MIT licence does not exempt it: the Art. 2(12) free and open-source
exemption does not apply to systems put into service as high-risk, or to systems
under Art. 5 or Art. 50.

High-risk obligations were deferred to **2 December 2027** by Regulation (EU)
2026/1744 (the Digital Omnibus on AI, in force 27 July 2026). Article 50
transparency duties were **not** deferred and have applied since 2 August 2026 —
which is why the candidate-facing AI disclosure is not optional.

What the code does about it:

| Requirement | Implementation |
| --- | --- |
| Human oversight (Art. 14, GDPR Art. 22) | Only a recruiter moves an application; the AI never decides. An Applicant can ask for a review by a person, which hides the score |
| Record-keeping (Art. 12) | provider, model, `promptHash`, `evaluatorVersion`, and one finding per Requirement with a quote and source, on every `Evaluation` |
| Data governance (Art. 10) | direct identifiers stripped before scoring (`lib/redact.ts`) |
| Transparency (Art. 50) | `components/ai-disclosure.tsx` on the apply form and status page; the review-without-AI action is on the status page |
| Accuracy (Art. 15) | **no accuracy figure is claimed** — see the limitations doc |

Full documentation, including what is still missing, is in
[`docs/compliance/`](docs/compliance/). None of it is legal advice, and no
software makes an organisation compliant.

---

## License

MIT — see [LICENSE](LICENSE).

