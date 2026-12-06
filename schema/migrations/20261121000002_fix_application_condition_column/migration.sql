-- The ApplicationCondition table was created with an "applicationId" column,
-- but the Prisma schema maps the relation field to "candidateId" (consistent
-- with ApplicationAnswer and EmailLog). Rename the column to match the client.
ALTER TABLE "ApplicationCondition" RENAME COLUMN "applicationId" TO "candidateId";