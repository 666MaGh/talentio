import { withDbContextScope } from "@/lib/db-context";
import { auth } from "@/lib/auth";
import { BOOKING_URL_KEY, isValidBookingUrl } from "@/lib/booking";
import { prisma } from "@/lib/prisma";
import { getActiveTenant } from "@/lib/tenant";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const DEFAULTS: Record<string, string> = {
  RETENTION_DAYS: "90",
  [BOOKING_URL_KEY]: "",
};

/**
 * Settings are per tenant. The role comes from the membership, not the user
 * row: the same person can be an admin in one organisation and a recruiter in
 * another.
 */
async function requireTenantAdmin() {
  const session = await auth();
  if (!session) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };

  const active = await getActiveTenant();
  if (!active) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  if (active.membership.role !== "ADMIN") {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { session, active };
}

export const GET = withDbContextScope(async function GET() {
  const { error } = await requireTenantAdmin();
  if (error) return error;

  const active = (await getActiveTenant())!;
  const rows = await prisma.setting.findMany({
    where: { tenantId: active.tenant.id },
  });
  const map: Record<string, string> = { ...DEFAULTS };
  for (const row of rows) map[row.key] = row.value;
  return NextResponse.json(map);
});

const updateSchema = z.object({
  RETENTION_DAYS: z.coerce.number().int().min(1).max(3650),
  // A web link, or empty to remove it.
  [BOOKING_URL_KEY]: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === "" || isValidBookingUrl(v), "Enter a full web link, starting with https://")
    .optional(),
});

export const PUT = withDbContextScope(async function PUT(req: NextRequest) {
  const { active, error } = await requireTenantAdmin();
  if (error) return error;
  const tenantId = active!.tenant.id;

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  await prisma.setting.upsert({
    where: { tenantId_key: { tenantId, key: "RETENTION_DAYS" } },
    update: { value: String(parsed.data.RETENTION_DAYS) },
    create: {
      tenantId,
      key: "RETENTION_DAYS",
      value: String(parsed.data.RETENTION_DAYS),
    },
  });

  const bookingUrl = parsed.data[BOOKING_URL_KEY];
  if (bookingUrl !== undefined) {
    if (bookingUrl === "") {
      await prisma.setting.deleteMany({ where: { tenantId, key: BOOKING_URL_KEY } });
    } else {
      await prisma.setting.upsert({
        where: { tenantId_key: { tenantId, key: BOOKING_URL_KEY } },
        update: { value: bookingUrl },
        create: { tenantId, key: BOOKING_URL_KEY, value: bookingUrl },
      });
    }
  }

  return NextResponse.json({
    RETENTION_DAYS: parsed.data.RETENTION_DAYS,
    [BOOKING_URL_KEY]: bookingUrl ?? "",
  });
});