-- Applications move from a single status to Board stages.
-- Existing rows keep their meaning: Shortlisted → Screening, Accepted → Offer,
-- Rejected → Rejected, everything else (Applied, Analysing, Needs review) → New.

ALTER TABLE "Candidate" ADD COLUMN "stage" TEXT NOT NULL DEFAULT 'NEW';
ALTER TABLE "Candidate" ADD COLUMN "phone" TEXT;
ALTER TABLE "Candidate" ADD COLUMN "coverLetterPath" TEXT;
ALTER TABLE "Candidate" ADD COLUMN "coverLetterText" TEXT NOT NULL DEFAULT '';

UPDATE "Candidate" SET "stage" = CASE "status"
    WHEN 'SHORTLISTED' THEN 'SCREENING'
    WHEN 'ACCEPTED' THEN 'OFFER'
    WHEN 'REJECTED' THEN 'REJECTED'
    ELSE 'NEW'
END;

ALTER TABLE "Candidate" DROP COLUMN "status";