# Postgres + Row-Level Security migration plan

Decision 2026-12-08: move Talentio from SQLite to Postgres with row-level
security enabled from day one, so tenant isolation no longer rests on the
application layer alone. Sequenced after the security-fix batch (P1–P3,
commits f835571..fb76b1a), which is database-independent.

## Current state (facts this plan builds on)

- `schema/schema.prisma` declares `provider = "sqlite"`; the client is
  generated into `generated/` and opened through
  `@prisma/adapter-better-sqlite3` in `lib/prisma.ts`.
- 21 models, 26 `tenantId` columns. Enums (`QuestionType`, `RequirementKind`,
  `ApplicationStage`, `EmailType`) exist and Postgres supports them natively.
- Production: single container on `talentio.cloud`, Caddy in front, SQLite
  file at `/data/app.db` (bind mount `./data`), uploads as plain files in
  `./uploads`. `deploy/backup.sh` snapshots SQLite daily, 14-day retention.
- No raw SQL anywhere in the codebase — every query is the Prisma query
  builder, so switching the engine does not touch call sites.
- Isolation today is application-level: every sensitive query scopes by
  `tenantId` via `getActiveTenant()`/`authoriseRecruiter()`. Audited
  2026-12-08 with no cross-tenant IDOR found. RLS adds a second wall.

## Goals

1. Postgres as the production engine, with the same dev experience
   (`pnpm dev`, seeds, tests keep working).
2. RLS enforced by the database for every tenant-scoped table: a bug that
   forgets a `tenantId` filter reads nothing instead of another
   organisation's data.
3. Zero data loss: the SQLite file stays untouched and servable until the
   Postgres copy is verified, then archived.
4. Every future table is forced to state its isolation class (CI check).

## Non-goals

- No rewrite of queries, no new ORM. Prisma stays; only the adapter changes.
- No schema redesign beyond what the provider switch requires.
- No sharding, partitioning or read replicas.

## RLS model

Two database roles:

- `talentio_app` — the only role the Next.js app connects with. No BYPASSRLS,
  **not** the table owner (an owner bypasses RLS unless `FORCE` is set; use
  both belt and suspenders anyway).
- `talentio_admin` — used only by CLI paths: `prisma migrate`, seed, the data
  migration script, and any backfill. Owns the tables.

Three isolation classes, one per table, decided up front:

| Class | Rule | Tables (initial) |
| --- | --- | --- |
| TENANT | `tenant_id = current_setting('app.tenant_id', true)` | Job, Requirement, ScreeningQuestion, ScreeningOption, ApplicationAnswer, ApplicationCondition, JobView, Application, Evaluation, Setting, EmailTemplate, TodoDismissal, EmailLog, Message, LlmUsage |
| USER | `user_id = current_setting('app.user_id', true)` or tenant-scoped for tenant queries | Membership, Passkey, PasskeyChallenge |
| GLOBAL | policy grants all rows to `talentio_app` (explicitly written, not defaulted) | Tenant (read by id/slug only), User, PlatformSetting |

The login flow reads a user's memberships before any tenant is chosen, which
is why `Membership` is USER-scoped with `app.user_id` and gets the tenant
GUC as an alternative predicate.

Per request, the app sets both GUCs inside the same transaction as the
queries:

```sql
SELECT set_config('app.user_id', $1, true), set_config('app.tenant_id', $2, true);
```

Prisma has no first-class RLS support, so every query runs inside an
interactive transaction that sets the GUCs first. This is implemented once in
`lib/prisma.ts` (a client extension wrapping each operation in
`prisma.$transaction`), not per call site. Paths that must not see GUCs —
public application submission resolves the tenant from the job — set only
`app.tenant_id` and none of `app.user_id`.

`ALTER TABLE ... FORCE ROW LEVEL SECURITY` on every tenant/user-scoped table
so even the table owner is subject to policies.

## Work packages

Each is an independent PR, in this order.

**WP1 — Engine switch (dev only).** `provider = "postgresql"` in the schema,
`@prisma/adapter-pg` + `pg` dependencies, a `db` service in
`docker-compose.dev.yml`, `DATABASE_URL` pointing at it, regenerate the
client, migration baseline re-created against Postgres, `pnpm check` green.
No production change yet. Check enums and `@db.*` attributes surface
(Prisma/SQLite has no column types to carry over — lengths and defaults are
re-declared where Postgres needs them).

**WP2 — RLS foundation.** `deploy/rls.sql` declaring the roles, the policy
for every table, and `FORCE ROW LEVEL SECURITY`. The GUC-setting client
extension in `lib/prisma.ts`. A test that runs two tenants' queries through
the extension and asserts zero cross-read. Startup guard: the app refuses to
serve when it connects as a role that can read a tenant table without a
tenant set (spot-check at boot, like the Inngest signing-key guard).

**WP3 — Isolation inventory as CI.** A test that parses `schema/schema.prisma`
and asserts every model with a `tenantId`/`userId` field appears in
`deploy/rls.sql` with the matching policy class. Fails the build when a new
table is added without a policy, so the RLS wall cannot silently grow holes.

**WP4 — Data migration.** One-off `scripts/migrate-sqlite-to-pg.ts`: reads
the SQLite file, writes Postgres in dependency order (Tenant → User →
Membership → Job → …), preserves IDs and timestamps, and verifies by table
counts plus checksums on a sample. Production runs it against a copy of
`/data/app.db` first; the original is never modified.

**WP5 — Deploy + ops.** `deploy/compose.yaml` gains a `db` service (Postgres
with a healthcheck, bind-mounted `./data/pg`), the app's `DATABASE_URL`
switches, `deploy.sh` runs `prisma migrate deploy` as `talentio_admin`
before restarting the app, and `deploy/backup.sh` becomes `pg_dump`
(14-day retention unchanged). `MIGRATION.md` documents restore.

**WP6 — Cutover.** Maintenance window (minutes, not hours — small dataset):
stop app → run WP4 script against live SQLite → start app on Postgres →
smoke test (sign in, board, apply on a public job, inbound mail) → keep the
SQLite file in `data/` untouched for two weeks, then archive it.

## Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Table owner silently bypasses RLS | App role is never the owner; `FORCE ROW LEVEL SECURITY` anyway; WP2 boot guard |
| A query forgets the GUC and reads nothing (availability, not leakage) | Client extension sets GUCs centrally; WP2 test covers the public flow that has no user yet |
| Interactive transaction per query adds latency | Acceptable at this scale; re-visit with PgBouncer transaction pooling only if measured |
| `prisma migrate` as the app role would fail under RLS | Migrations always run as `talentio_admin` (WP5 pins this) |
| Seed/scripts assume SQLite file access | WP1 keeps dev simple; seed runs as `talentio_admin` |
| Data drift between engines (enums, BigInt `LlmUsage` amounts) | WP4 verifies counts and sample checksums; BigInt maps natively to `bigint` |

## Acceptance criteria

- `pnpm check` green with Postgres in dev.
- Two-tenant RLS test: with `app.tenant_id` set to A, every read of B's rows
  returns empty; writes fail.
- CI fails when a tenant-scoped model lacks a policy.
- Post-deploy smoke test passes and `LlmUsage` ledger rows match the
  SQLite counts to the last row.
