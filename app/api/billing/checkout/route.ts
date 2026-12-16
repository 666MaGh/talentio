import { billingErrorResponse, BillingError, billingOrigin, requireBillingAdmin } from "@/lib/billing-checkout-access";
import { openSubscriptionCheckout } from "@/lib/billing-checkout";
import { withDbContextScope } from "@/lib/db-context";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { z } from "zod";

const checkout = z.object({
  tenantId: z.string().min(1).max(128),
  plan: z.enum(["annual", "monthly"]),
  jobId: z.string().min(1).max(128).optional(),
});

export const POST = withDbContextScope(async function POST(request: Request) {
  try {
    const origin = billingOrigin(request);
    const parsed = checkout.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new BillingError(400, "Select a valid workspace and plan.");
    const { tenantId, plan, jobId } = parsed.data;
    await requireBillingAdmin(tenantId);
    if (jobId && !await prisma.job.findFirst({ where: { id: jobId, tenantId }, select: { id: true } })) {
      throw new BillingError(404, "This listing could not be found in your workspace.");
    }
    const url = await openSubscriptionCheckout(tenantId, plan, jobId ?? null, origin);
    return NextResponse.json({ url });
  } catch (error) {
    return billingErrorResponse(error);
  }
});
