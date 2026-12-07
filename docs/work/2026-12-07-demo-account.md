# The demo becomes the real application, read-only

Implemented locally on 2026-12-07. Starting HEAD: `beb5a361` (`origin/main`, after PR #6). The
working tree was clean at that revision; the stale local branch `talentio-public` was left alone.

## The problem

`/demo` was a second, hand-built copy of the application: `components/demo/*`, `lib/demo-data.ts`
and seven pages under `app/demo/`, with their own sidebar, their own browser-held state and their
own visual language. It drifted from the product by construction — the dashboard, the applicant
view and the board all had demo branches in them — and a visitor never saw what a recruiter sees.

## What it is now

The demo organisation is an ordinary organisation with one ordinary member: the published demo
account (`lib/demo-account.ts`), an ADMIN, so the whole flow is visible. `/demo` is a public page
with one button; that button signs the visitor in as that account and drops them in `/recruiter`.
Everything under `components/demo/`, `lib/demo-data.ts` and the demo's own pages is deleted, and
the `demo` branches in `DashboardClient` are gone with them.

Nothing the visitor does is saved, and the guarantee does not depend on the interface:

- Every write from a demo session is refused in `middleware.ts`. The Auth.js session token carries
  a demo flag set in `lib/auth.ts`, so a visitor cannot clear it, and the decision needs no
  database. Refusing at the middleware covers routes added later, not only today's.
- The public apply route refuses applications to the demo organisation, and the public job page
  says so instead of showing a form.
- Mail (`lib/email.ts`) and scoring (`lib/ai.ts`) are refused for the demo organisation wherever
  they start, including the queue and cron paths that no session check can see. The queue treats
  the refusal as "nothing to do", like an AI cap.

The fictional CVs keep working: the seeded applications carry résumé text, so the real applicant
view renders it, and `app/demo/[file]/route.ts` serves the download link to a signed-in member of
the demo organisation only.

## Verification

- `pnpm check`: exit 0. Lint, typecheck and 112 tests pass, none failed or skipped (105 before;
  `tests/demo-account.test.ts` adds 7 for the write rule). The build ran through the pre-commit
  hook.
- Local dev server against a copy of `dev.db` at `/tmp/talentio-demo-test.db`, seeded with
  `scripts/seed-demo.ts`. The Developer's own `dev.db` was not written to.
- `POST /demo/login` returns 307 to `/recruiter` with a session cookie; the session reads as
  `demo@talentio.cloud`, role `ADMIN`.
- With a demo session: `GET` on `/recruiter`, `/recruiter/all`, `/recruiter/todo`,
  `/recruiter/board`, `/dashboard`, `/admin` and `/demo` all return 200. `POST` and `PATCH` on
  `/api/tenant` return 403 with the demo message, and the organisation's `primaryColor` is
  unchanged in the database afterwards.
- With a non-demo session (a user created in the test copy): `POST /api/tenant` passes the
  middleware and reaches the route's own validation. The refusal is scoped to the demo account.
- Unauthenticated `POST /api/candidates` for a demo job returns 403 with the message; for a
  non-demo job it passes the guard and fails later validation as before.
- `/demo/cv-<id>.txt` returns the fictional CV for a demo session, 401 without one and 401 for a
  member of another organisation.
- A throwaway script (since deleted) called `evaluateApplication` and `sendApplicationEmail` for a
  demo application: scoring threw `DemoReadOnlyError`, and mail returned
  `{"status":"skipped","reason":"demo"}` with `RESEND_API_KEY` unset, so nothing could send either
  way.

## Not verified

- The button was driven through `fetch` and the route handler directly; the browser click itself
  was not exercised.
- Production: the demo account has to be created there by running `scripts/seed-demo.ts` in the
  container, because `SEED_ON_START=false` on the server and the seed skips a tenant that already
  exists. Not run yet.
- Inngest runs in production with a real event key; the queue's refusal path was read, not run.
