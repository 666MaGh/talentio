-- Row-level security for Talentio on Postgres.
--
-- Applied as the database owner (dev: docker exec in the postgres container):
--   docker compose -f docker-compose.dev.yml exec -T db \
--     psql -U talentio -d talentio < schema/rls.sql
--
-- The app connects as talentio_app and only sees rows for the tenant and
-- user named per request in the session GUCs app.tenant_id / app.user_id,
-- which lib/pg-pool.ts sets from the request's DbContext. Unset GUCs compare
-- NULL against everything, so a query without context reads no tenant rows.
--
-- app.bypass_rls = 'on' is set only by narrow server-side lookups where no
-- tenant is known yet (public job anchor by id, webhook dedup, background
-- sweeps, the platform admin). No code path feeds user input into set_config,
-- and there is no raw SQL — so the bypass cannot be reached by an attacker.
--
-- Idempotent: safe to re-run after every schema change that adds tables.

DO $do$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'talentio_app') THEN
    -- Dev credential. Production provisions its own password (WP5).
    CREATE ROLE talentio_app LOGIN PASSWORD 'talentio_app';
  END IF;
END $do$;

GRANT USAGE ON SCHEMA public TO talentio_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO talentio_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO talentio_app;
ALTER DEFAULT PRIVILEGES FOR ROLE talentio IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO talentio_app;
ALTER DEFAULT PRIVILEGES FOR ROLE talentio IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO talentio_app;

-- ─── TENANT class: the row carries tenantId directly ────────────────────────

ALTER TABLE "Job" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Job" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "Job";
CREATE POLICY tenant_isolation ON "Job"
  USING ("tenantId" = current_setting('app.tenant_id', true)
         OR current_setting('app.bypass_rls', true) = 'on')
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true)
         OR current_setting('app.bypass_rls', true) = 'on');

-- In the product this model is the Application.
ALTER TABLE "Candidate" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Candidate" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "Candidate";
CREATE POLICY tenant_isolation ON "Candidate"
  USING ("tenantId" = current_setting('app.tenant_id', true)
         OR current_setting('app.bypass_rls', true) = 'on')
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true)
         OR current_setting('app.bypass_rls', true) = 'on');

ALTER TABLE "Evaluation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Evaluation" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "Evaluation";
CREATE POLICY tenant_isolation ON "Evaluation"
  USING ("tenantId" = current_setting('app.tenant_id', true)
         OR current_setting('app.bypass_rls', true) = 'on')
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true)
         OR current_setting('app.bypass_rls', true) = 'on');

ALTER TABLE "Setting" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Setting" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "Setting";
CREATE POLICY tenant_isolation ON "Setting"
  USING ("tenantId" = current_setting('app.tenant_id', true)
         OR current_setting('app.bypass_rls', true) = 'on')
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true)
         OR current_setting('app.bypass_rls', true) = 'on');

ALTER TABLE "EmailTemplate" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EmailTemplate" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "EmailTemplate";
CREATE POLICY tenant_isolation ON "EmailTemplate"
  USING ("tenantId" = current_setting('app.tenant_id', true)
         OR current_setting('app.bypass_rls', true) = 'on')
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true)
         OR current_setting('app.bypass_rls', true) = 'on');

ALTER TABLE "Message" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Message" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "Message";
CREATE POLICY tenant_isolation ON "Message"
  USING ("tenantId" = current_setting('app.tenant_id', true)
         OR current_setting('app.bypass_rls', true) = 'on')
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true)
         OR current_setting('app.bypass_rls', true) = 'on');

ALTER TABLE "LlmUsage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LlmUsage" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "LlmUsage";
CREATE POLICY tenant_isolation ON "LlmUsage"
  USING ("tenantId" = current_setting('app.tenant_id', true)
         OR current_setting('app.bypass_rls', true) = 'on')
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true)
         OR current_setting('app.bypass_rls', true) = 'on');

-- ─── CHILD class: no tenantId of its own; reached through a parent whose
-- ─── policy already filters by the GUC, so the EXISTS inherits that filter.

ALTER TABLE "Requirement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Requirement" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "Requirement";
CREATE POLICY tenant_isolation ON "Requirement"
  USING (EXISTS (SELECT 1 FROM "Job" WHERE "Job"."id" = "Requirement"."jobId")
         OR current_setting('app.bypass_rls', true) = 'on')
  WITH CHECK (EXISTS (SELECT 1 FROM "Job" WHERE "Job"."id" = "Requirement"."jobId")
         OR current_setting('app.bypass_rls', true) = 'on');

ALTER TABLE "ScreeningQuestion" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ScreeningQuestion" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "ScreeningQuestion";
CREATE POLICY tenant_isolation ON "ScreeningQuestion"
  USING (EXISTS (SELECT 1 FROM "Job" WHERE "Job"."id" = "ScreeningQuestion"."jobId")
         OR current_setting('app.bypass_rls', true) = 'on')
  WITH CHECK (EXISTS (SELECT 1 FROM "Job" WHERE "Job"."id" = "ScreeningQuestion"."jobId")
         OR current_setting('app.bypass_rls', true) = 'on');

ALTER TABLE "JobView" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "JobView" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "JobView";
CREATE POLICY tenant_isolation ON "JobView"
  USING (EXISTS (SELECT 1 FROM "Job" WHERE "Job"."id" = "JobView"."jobId")
         OR current_setting('app.bypass_rls', true) = 'on')
  WITH CHECK (EXISTS (SELECT 1 FROM "Job" WHERE "Job"."id" = "JobView"."jobId")
         OR current_setting('app.bypass_rls', true) = 'on');

ALTER TABLE "ScreeningOption" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ScreeningOption" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "ScreeningOption";
CREATE POLICY tenant_isolation ON "ScreeningOption"
  USING (EXISTS (
            SELECT 1
            FROM "ScreeningQuestion"
            JOIN "Job" ON "Job"."id" = "ScreeningQuestion"."jobId"
            WHERE "ScreeningQuestion"."id" = "ScreeningOption"."questionId")
         OR current_setting('app.bypass_rls', true) = 'on')
  WITH CHECK (EXISTS (
            SELECT 1
            FROM "ScreeningQuestion"
            JOIN "Job" ON "Job"."id" = "ScreeningQuestion"."jobId"
            WHERE "ScreeningQuestion"."id" = "ScreeningOption"."questionId")
         OR current_setting('app.bypass_rls', true) = 'on');

-- Children of the Application (model Candidate).
ALTER TABLE "CandidateAnswer" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CandidateAnswer" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "CandidateAnswer";
CREATE POLICY tenant_isolation ON "CandidateAnswer"
  USING (EXISTS (SELECT 1 FROM "Candidate" WHERE "Candidate"."id" = "CandidateAnswer"."candidateId")
         OR current_setting('app.bypass_rls', true) = 'on')
  WITH CHECK (EXISTS (SELECT 1 FROM "Candidate" WHERE "Candidate"."id" = "CandidateAnswer"."candidateId")
         OR current_setting('app.bypass_rls', true) = 'on');

ALTER TABLE "ApplicationCondition" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ApplicationCondition" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "ApplicationCondition";
CREATE POLICY tenant_isolation ON "ApplicationCondition"
  USING (EXISTS (SELECT 1 FROM "Candidate" WHERE "Candidate"."id" = "ApplicationCondition"."candidateId")
         OR current_setting('app.bypass_rls', true) = 'on')
  WITH CHECK (EXISTS (SELECT 1 FROM "Candidate" WHERE "Candidate"."id" = "ApplicationCondition"."candidateId")
         OR current_setting('app.bypass_rls', true) = 'on');

ALTER TABLE "TodoDismissal" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TodoDismissal" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "TodoDismissal";
CREATE POLICY tenant_isolation ON "TodoDismissal"
  USING (EXISTS (SELECT 1 FROM "Candidate" WHERE "Candidate"."id" = "TodoDismissal"."applicationId")
         OR current_setting('app.bypass_rls', true) = 'on')
  WITH CHECK (EXISTS (SELECT 1 FROM "Candidate" WHERE "Candidate"."id" = "TodoDismissal"."applicationId")
         OR current_setting('app.bypass_rls', true) = 'on');

ALTER TABLE "EmailLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EmailLog" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "EmailLog";
CREATE POLICY tenant_isolation ON "EmailLog"
  USING (EXISTS (SELECT 1 FROM "Candidate" WHERE "Candidate"."id" = "EmailLog"."candidateId")
         OR current_setting('app.bypass_rls', true) = 'on')
  WITH CHECK (EXISTS (SELECT 1 FROM "Candidate" WHERE "Candidate"."id" = "EmailLog"."candidateId")
         OR current_setting('app.bypass_rls', true) = 'on');

-- ─── USER class: scoped to the signed-in user before any tenant is chosen ───

ALTER TABLE "Membership" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Membership" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS membership_isolation ON "Membership";
CREATE POLICY membership_isolation ON "Membership"
  USING ("userId" = current_setting('app.user_id', true)
         OR "tenantId" = current_setting('app.tenant_id', true)
         OR current_setting('app.bypass_rls', true) = 'on')
  WITH CHECK ("userId" = current_setting('app.user_id', true)
         OR "tenantId" = current_setting('app.tenant_id', true)
         OR current_setting('app.bypass_rls', true) = 'on');

-- ─── GLOBAL class: reachable before a tenant exists (login, signup, public
-- ─── pages). The policy is written explicitly so a table is never silently
-- ─── unprotected by an omission.

ALTER TABLE "Tenant" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Tenant" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS class_global ON "Tenant";
CREATE POLICY class_global ON "Tenant" USING (true) WITH CHECK (true);

ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "User" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS class_global ON "User";
CREATE POLICY class_global ON "User" USING (true) WITH CHECK (true);

ALTER TABLE "PlatformSetting" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PlatformSetting" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS class_global ON "PlatformSetting";
CREATE POLICY class_global ON "PlatformSetting" USING (true) WITH CHECK (true);

-- WebAuthn credentials are read by credential id during login, before any
-- user context exists; the ids are 128-bit random and the challenges are
-- single-use, so neither can be enumerated through this policy.
ALTER TABLE "Passkey" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Passkey" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS class_global ON "Passkey";
CREATE POLICY class_global ON "Passkey" USING (true) WITH CHECK (true);

ALTER TABLE "PasskeyChallenge" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PasskeyChallenge" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS class_global ON "PasskeyChallenge";
CREATE POLICY class_global ON "PasskeyChallenge" USING (true) WITH CHECK (true);
