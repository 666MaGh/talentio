import logger from "@/lib/logger";
import { MICRO } from "@/lib/llm-billing";
import { prisma } from "@/lib/prisma";
import { getSuperAdminSession } from "@/lib/super-admin";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

/**
 * Per-tenant pricing override. null resets a field to the platform default.
 * Super admin only: a tenant admin must not be able to set their own price.
 */
const schema = z.object({
  multiplier: z.number().min(1).max(1000).nullable().optional(),
  capUsd: z.number().min(0).max(1_000_000).nullable().optional(),
});

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSuperAdminSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const { id } = await params;
  const tenant = await prisma.tenant.findUnique({ where: { id }, select: { id: true } });
  if (!tenant) return NextResponse.json({ error: "Organisation not found" }, { status: 404 });

  const { multiplier, capUsd } = parsed.data;
  await prisma.tenant.update({
    where: { id },
    data: {
      ...(multiplier !== undefined && { llmMultiplier: multiplier }),
      ...(capUsd !== undefined && {
        llmCapMicroUsd: capUsd === null ? null : BigInt(Math.round(capUsd * MICRO)),
      }),
    },
  });
  logger.info({ by: session.user?.email, tenantId: id, multiplier, capUsd }, "Platform: tenant pricing changed");
  return NextResponse.json({ ok: true });
}
