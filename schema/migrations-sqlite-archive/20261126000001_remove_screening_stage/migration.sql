-- The Screening stage is gone: New already means "waiting for a Recruiter".
-- Applications in Screening move to New. Stage is stored as plain text in
-- SQLite, so only the data changes.
UPDATE "Candidate" SET "stage" = 'NEW' WHERE "stage" = 'SCREENING';
