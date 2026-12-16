ALTER TABLE "Tenant"
  ADD COLUMN "stripeCustomerId" TEXT,
  ADD COLUMN "stripeSubscriptionId" TEXT,
  ADD COLUMN "billingStatus" TEXT,
  ADD COLUMN "billingPlan" TEXT,
  ADD COLUMN "billingPeriodEnd" TIMESTAMP(3),
  ADD COLUMN "billingSyncVersion" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "billingCheckoutAttempt" TEXT,
  ADD COLUMN "billingCheckoutSessionId" TEXT,
  ADD COLUMN "billingCheckoutPlan" TEXT,
  ADD COLUMN "billingCheckoutJobId" TEXT;

CREATE UNIQUE INDEX "Tenant_stripeCustomerId_key" ON "Tenant"("stripeCustomerId");
CREATE UNIQUE INDEX "Tenant_stripeSubscriptionId_key" ON "Tenant"("stripeSubscriptionId");
