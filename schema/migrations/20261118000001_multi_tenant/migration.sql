-- Multi-tenancy: introduce Tenant + Membership and scope every tenant-owned
-- table to a tenant. Existing rows are backfilled onto a single "Default
-- Organization" so a pre-existing deployment keeps working after the upgrade.
--
-- SQLite cannot alter a primary key or a unique constraint in place, so the
-- affected tables are rebuilt (create new, copy, drop, rename) — the same
-- pattern Prisma uses for RedefineTables.

PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;

-- CreateTable
CREATE TABLE "Tenant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "logoUrl" TEXT,
    "primaryColor" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Membership" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'RECRUITER',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Membership_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Membership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Backfill: one tenant holding everything that exists today.
INSERT INTO "Tenant" ("id", "name", "slug", "createdAt", "updatedAt")
VALUES ('tenant_default', 'Default Organization', 'default', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- Every existing user is an ADMIN of that tenant.
INSERT INTO "Membership" ("id", "tenantId", "userId", "role", "createdAt")
SELECT 'mem_' || "id", 'tenant_default', "id", 'ADMIN', CURRENT_TIMESTAMP FROM "User";

-- CreateIndex
CREATE UNIQUE INDEX "Tenant_slug_key" ON "Tenant"("slug");
CREATE UNIQUE INDEX "Membership_tenantId_userId_key" ON "Membership"("tenantId", "userId");
CREATE INDEX "Membership_userId_idx" ON "Membership"("userId");

-- RedefineTables
CREATE TABLE "new_Job" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "location" TEXT,
    "customPrompt" TEXT,
    "threshold" INTEGER NOT NULL DEFAULT 75,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "createdById" TEXT,
    CONSTRAINT "Job_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Job_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Job" ("id", "tenantId", "slug", "title", "description", "location", "customPrompt", "threshold", "isActive", "createdAt", "updatedAt", "createdById")
SELECT "id", 'tenant_default', "slug", "title", "description", "location", "customPrompt", "threshold", "isActive", "createdAt", "updatedAt", "createdById" FROM "Job";
DROP TABLE "Job";
ALTER TABLE "new_Job" RENAME TO "Job";
CREATE UNIQUE INDEX "Job_tenantId_slug_key" ON "Job"("tenantId", "slug");
CREATE INDEX "Job_tenantId_idx" ON "Job"("tenantId");

CREATE TABLE "new_Candidate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "resumePath" TEXT NOT NULL,
    "resumeText" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'APPLIED',
    "appliedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "jobId" TEXT,
    "consentGiven" BOOLEAN NOT NULL DEFAULT false,
    "consentAt" DATETIME,
    "privacyPolicyVersion" TEXT,
    "emailOptOut" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "Candidate_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Candidate_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Candidate" ("id", "tenantId", "name", "email", "resumePath", "resumeText", "status", "appliedAt", "updatedAt", "jobId", "consentGiven", "consentAt", "privacyPolicyVersion", "emailOptOut")
SELECT "id", 'tenant_default', "name", "email", "resumePath", "resumeText", "status", "appliedAt", "updatedAt", "jobId", "consentGiven", "consentAt", "privacyPolicyVersion", "emailOptOut" FROM "Candidate";
DROP TABLE "Candidate";
ALTER TABLE "new_Candidate" RENAME TO "Candidate";
CREATE INDEX "Candidate_tenantId_jobId_idx" ON "Candidate"("tenantId", "jobId");

CREATE TABLE "new_Evaluation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "reasoning" TEXT NOT NULL,
    "pros" TEXT NOT NULL,
    "cons" TEXT NOT NULL,
    "promptSnapshot" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'unknown',
    "model" TEXT NOT NULL DEFAULT 'unknown',
    "promptHash" TEXT NOT NULL DEFAULT '',
    "evaluatorVersion" TEXT NOT NULL DEFAULT '',
    "redactions" TEXT NOT NULL DEFAULT '{}',
    "autoDecision" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "candidateId" TEXT NOT NULL,
    CONSTRAINT "Evaluation_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Evaluation_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Evaluation" ("id", "tenantId", "score", "reasoning", "pros", "cons", "promptSnapshot", "provider", "model", "promptHash", "evaluatorVersion", "redactions", "autoDecision", "createdAt", "candidateId")
SELECT "id", 'tenant_default', "score", "reasoning", "pros", "cons", "promptSnapshot", "provider", "model", "promptHash", "evaluatorVersion", "redactions", "autoDecision", "createdAt", "candidateId" FROM "Evaluation";
DROP TABLE "Evaluation";
ALTER TABLE "new_Evaluation" RENAME TO "Evaluation";
CREATE UNIQUE INDEX "Evaluation_candidateId_key" ON "Evaluation"("candidateId");
CREATE INDEX "Evaluation_tenantId_idx" ON "Evaluation"("tenantId");

CREATE TABLE "new_Setting" (
    "tenantId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Setting_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Setting_pkey" PRIMARY KEY ("tenantId", "key")
);
INSERT INTO "new_Setting" ("tenantId", "key", "value", "updatedAt")
SELECT 'tenant_default', "key", "value", "updatedAt" FROM "Setting";
DROP TABLE "Setting";
ALTER TABLE "new_Setting" RENAME TO "Setting";

CREATE TABLE "new_EmailTemplate" (
    "tenantId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "EmailTemplate_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "EmailTemplate_pkey" PRIMARY KEY ("tenantId", "type")
);
INSERT INTO "new_EmailTemplate" ("tenantId", "type", "subject", "body", "updatedAt")
SELECT 'tenant_default', "type", "subject", "body", "updatedAt" FROM "EmailTemplate";
DROP TABLE "EmailTemplate";
ALTER TABLE "new_EmailTemplate" RENAME TO "EmailTemplate";

PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;