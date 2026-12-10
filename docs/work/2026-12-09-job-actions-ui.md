# Job actions, colour coding and AI description assessment (2026-12-09)

Branch: `feat/job-actions-ui` from `origin/main` (`6382836`). Carries the
uncommitted demo-login fix from 2026-12-09 (`app/demo/login/route.ts`,
`lib/db-context.ts`) plus removal of a leftover debug log in
`lib/session-check.ts`.

## Requested (user-approved batch)

1. Landing-page card matches the backend applicant card.
2. Clearer colour coding: All Applications list, dashboard, Recent applications.
3. Archive guard: a job with applications outside HIRED/REJECTED cannot be archived.
4. Copy-link icon becomes the classic chain-link icon (`LinkSimpleIcon`).
5. Duplicate/copy a job, using today's copy icon (`CopySimpleIcon`).
6. AI assessment also weighs the job description prose, not only requirements.
7. New admin credentials: rotate `admin@talentio.cloud` password (A) and add a
   new super-admin account (B, email pending from user). Secrets never enter git.
8. Passkeys: verify the synced-passkey flow (iCloud Keychain / Chrome password
   manager) and say so in the UI copy. Registration already uses
   `residentKey: "required"`.

## Checks

- `pnpm check` — 121/121 tests pass (118 existing + 3 new archive-guard tests).
- Local end-to-end against dev Postgres (admin@talentio.local):
  duplicate → 201, copy carries all 5 requirements, starts unpublished;
  archive with a NEW application → 409 with the guard message; after moving
  the application to HIRED → 200 archived. Test rows deleted afterwards.
- Prod admin rotation (A): new bcrypt hash set for `admin@talentio.cloud`
  (first attempt mangled by remote shell `$` expansion; redone via stdin,
  verified `$2b$12$` prefix), login verified against talentio.cloud,
  `/admin` returns 200. Password delivered to the user once, never committed.
- B (new super-admin account) pending: needs the email address from the user,
  then create the User + set `SUPER_ADMIN_EMAILS` in prod `.env` + recreate app.

## Status

Committed (`3b6067c`), pushed, **PR #10 merged 2026-12-10 (`1376d79`)**,
branch deleted locally and on origin, local `main` reset to `origin/main`.
Deployed 2026-12-09 and verified in prod: demo login POST returns 200
`{ok:true}` and lands on `/recruiter` (original 403 bug gone), duplicate
endpoint 201 + test draft deleted, landing page serves the new card with
stage tones. The app container exited cleanly right after the deploy
script's image check; restarted with
`docker compose up -d --force-recreate --no-deps app`, healthy on
`talentio:current`.

Admin B done 2026-12-10: User `hello@appliato.com` created in prod with a
generated password (delivered in chat once, never committed),
`SUPER_ADMIN_EMAILS=hello@appliato.com,admin@talentio.cloud` set in prod
`.env`, app recreated; login and `/admin/platform` verified (200). Passkey
flow device-tested by the user on 2026-12-10 — works.
