-- A Job a Recruiter has finished with. Archiving closes the public page and
-- keeps the Job (and its Applications) out of the default list.
ALTER TABLE "Job" ADD COLUMN "archivedAt" DATETIME;