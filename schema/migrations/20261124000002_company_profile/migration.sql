-- Add company profile fields to Tenant
ALTER TABLE "Tenant" ADD COLUMN "companyDescription" TEXT;
ALTER TABLE "Tenant" ADD COLUMN "toneDescription" TEXT;