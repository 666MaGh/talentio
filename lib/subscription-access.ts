export const subscriptionAccessSelect = {
  isTrial: true,
  billingStatus: true,
  billingPeriodEnd: true,
} as const;

export function hasPublishingAccess(tenant: {
  isTrial: boolean;
  billingStatus: string | null;
  billingPeriodEnd: Date | null;
}, now = new Date()): boolean {
  if (tenant.isTrial) return false;
  return tenant.billingStatus === null || (tenant.billingPeriodEnd !== null && tenant.billingPeriodEnd > now);
}

export function publishingTenantWhere(now: Date) {
  return {
    isTrial: false,
    OR: [{ billingStatus: null }, { billingPeriodEnd: { gt: now } }],
  };
}
