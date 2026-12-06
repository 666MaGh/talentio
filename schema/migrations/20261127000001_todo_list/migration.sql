-- When an Application last changed Stage, so the to-do list can tell how long
-- someone has waited for a decision. Existing rows start from updatedAt.
ALTER TABLE "Candidate" ADD COLUMN "stageChangedAt" DATETIME;
UPDATE "Candidate" SET "stageChangedAt" = "updatedAt" WHERE "stage" <> 'NEW';

-- To-dos a Recruiter dropped without doing them.
CREATE TABLE "TodoDismissal" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "applicationId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TodoDismissal_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Candidate" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "TodoDismissal_applicationId_kind_key" ON "TodoDismissal"("applicationId", "kind");
