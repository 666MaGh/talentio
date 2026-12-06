-- Add optional date and salary fields to Job
ALTER TABLE "Job" ADD COLUMN "salaryRange" TEXT;
ALTER TABLE "Job" ADD COLUMN "publishedAt" TEXT;
ALTER TABLE "Job" ADD COLUMN "expiresAt" TEXT;
ALTER TABLE "Job" ADD COLUMN "startDate" TEXT;