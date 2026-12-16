import { auth } from "@/lib/auth";
import { DEMO_TENANT_SLUG } from "@/lib/demo";
import { isDemoAccountEmail } from "@/lib/demo-account";
import logger from "@/lib/logger";
import { consumeRateLimit } from "@/lib/rate-limit";
import { getActiveTenant } from "@/lib/tenant";
import { NextResponse } from "next/server";

export class BillingError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export function billingOrigin(request: Request) {
  const configured = process.env.APP_URL || process.env.NEXTAUTH_URL;
  if (!configured && process.env.NODE_ENV === "production") {
    throw new BillingError(503, "Billing is not configured yet.");
  }
  const origin = new URL(configured || "http://localhost:3000").origin;
  if (request.headers.get("origin") !== origin) {
    throw new BillingError(403, "Open billing from your workspace.");
  }
  return origin;
}

export async function requireBillingAdmin(tenantId: string) {
  const session = await auth();
  const active = session?.user?.id ? await getActiveTenant() : null;
  if (!active) throw new BillingError(401, "Please sign in again.");
  if (active.tenant.id !== tenantId) {
    throw new BillingError(409, "Your active workspace changed. Reload billing to continue.");
  }
  if (active.membership.role !== "ADMIN") {
    throw new BillingError(403, "Only workspace administrators can manage billing.");
  }
  if (active.tenant.slug === DEMO_TENANT_SLUG || isDemoAccountEmail(session?.user?.email)) {
    throw new BillingError(403, "Billing is unavailable in the demo.");
  }
  if (!consumeRateLimit("billing", tenantId, 20, 60000).allowed) {
    throw new BillingError(429, "Please wait a minute and try again.");
  }
}

export function billingErrorResponse(error: unknown) {
  if (error instanceof BillingError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  logger.error({ message: error instanceof Error ? error.message : "Unexpected billing error" }, "Billing request failed");
  return NextResponse.json(
    { error: "Billing is temporarily unavailable. Please try again." },
    { status: 503 },
  );
}
