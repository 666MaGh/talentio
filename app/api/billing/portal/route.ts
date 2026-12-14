import { billingErrorResponse, BillingError, billingOrigin, requireBillingAdmin } from "@/lib/billing-checkout-access";
import { withDbContextScope } from "@/lib/db-context";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";
import { NextResponse } from "next/server";
import { z } from "zod";

const portal = z.object({ tenantId: z.string().min(1).max(128) });

export const POST = withDbContextScope(async function POST(request: Request) {
  try {
    const origin = billingOrigin(request);
    const parsed = portal.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new BillingError(400, "Select a valid workspace.");
    const { tenantId } = parsed.data;
    await requireBillingAdmin(tenantId);
    const tenant = await prisma.tenant.findUniqueOrThrow({
      where: { id: tenantId },
      select: { stripeCustomerId: true },
    });
    if (!tenant.stripeCustomerId) throw new BillingError(409, "No billing account exists yet.");
    const session = await getStripe().billingPortal.sessions.create({
      customer: tenant.stripeCustomerId,
      return_url: new URL("/recruiter/billing", origin).href,
    });
    return NextResponse.json({ url: session.url });
  } catch (error) {
    return billingErrorResponse(error);
  }
});
