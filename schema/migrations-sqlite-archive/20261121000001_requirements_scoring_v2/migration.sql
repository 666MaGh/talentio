-- Scoring v2: Requirement pills, Condition answers, fixed bands.
-- The AI score is built from Requirements with quoted evidence. The per-Job
-- threshold and custom prompt are gone; three fixed bands replace them.

CREATE TABLE "Requirement" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "jobId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'MUST',
    "interpretation" TEXT NOT NULL DEFAULT '',
    "isCondition" BOOLEAN NOT NULL DEFAULT false,
    "conditionText" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Requirement_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "Requirement_jobId_idx" ON "Requirement"("jobId");

CREATE TABLE "ApplicationCondition" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "applicationId" TEXT NOT NULL,
    "requirementId" TEXT NOT NULL,
    "answer" BOOLEAN NOT NULL,
    CONSTRAINT "ApplicationCondition_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Candidate" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ApplicationCondition_requirementId_fkey" FOREIGN KEY ("requirementId") REFERENCES "Requirement" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ApplicationCondition_applicationId_requirementId_key" ON "ApplicationCondition"("applicationId", "requirementId");

ALTER TABLE "Candidate" ADD COLUMN "reviewRequestedWithoutAi" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Candidate" ADD COLUMN "reviewRequestedAt" DATETIME;

ALTER TABLE "Evaluation" ADD COLUMN "findings" TEXT NOT NULL DEFAULT '[]';
ALTER TABLE "Evaluation" ADD COLUMN "strengths" TEXT NOT NULL DEFAULT '[]';
ALTER TABLE "Evaluation" ADD COLUMN "gaps" TEXT NOT NULL DEFAULT '[]';
ALTER TABLE "Evaluation" ADD COLUMN "riskFactors" TEXT NOT NULL DEFAULT '[]';

-- Keep old evaluations readable: their pros/cons become the two plain lists.
UPDATE "Evaluation" SET "strengths" = "pros", "gaps" = "cons" WHERE "strengths" = '[]';

-- The per-Job threshold and free-text prompt are replaced by fixed bands and
-- Requirement pills. Dropping them keeps old scores explainable through the
-- promptSnapshot and evaluatorVersion stored on each Evaluation.
ALTER TABLE "Job" DROP COLUMN "customPrompt";
ALTER TABLE "Job" DROP COLUMN "threshold";