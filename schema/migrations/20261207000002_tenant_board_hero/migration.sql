-- The public job board's own words and banner, set by the owner.
ALTER TABLE "Tenant" ADD COLUMN "heroHeadline" TEXT;
ALTER TABLE "Tenant" ADD COLUMN "heroImageUrl" TEXT;