import { withDbContextScope } from "@/lib/db-context";
import { HERO_IMAGE_MAX_BYTES } from "@/lib/hero-image";
import {
  HeroImageError,
  removeHeroImage,
  storeHeroImage,
} from "@/lib/hero-image.server";
import { prisma } from "@/lib/prisma";
import { getActiveTenant } from "@/lib/tenant";
import { NextRequest, NextResponse } from "next/server";

async function activeTenantAdmin() {
  const active = await getActiveTenant();
  if (!active) {
    return { response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  if (active.membership.role !== "ADMIN") {
    return { response: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { tenantId: active.tenant.id };
}

/**
 * POST /api/tenant/hero-image  (multipart, field `file`)
 *
 * Replaces the job board image. The upload is converted to WebP variants and
 * the previous variants are removed once the new ones are saved.
 */
export const POST = withDbContextScope(async function POST(req: NextRequest) {
  const access = await activeTenantAdmin();
  if (!("tenantId" in access)) return access.response;

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Choose an image to upload" }, { status: 400 });
  }
  if (file.size > HERO_IMAGE_MAX_BYTES) {
    return NextResponse.json(
      { error: "The board image must be 10 MB or smaller" },
      { status: 413 },
    );
  }

  let heroImageUrl: string;
  try {
    heroImageUrl = await storeHeroImage(Buffer.from(await file.arrayBuffer()));
  } catch (error) {
    const message =
      error instanceof HeroImageError ? error.message : "Could not process that image";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const previous = await prisma.tenant.findUniqueOrThrow({
    where: { id: access.tenantId },
    select: { heroImageUrl: true },
  });
  await prisma.tenant.update({
    where: { id: access.tenantId },
    data: { heroImageUrl },
  });
  await removeHeroImage(previous.heroImageUrl);

  return NextResponse.json({ heroImageUrl });
});

/** DELETE /api/tenant/hero-image: removes the job board image and its files. */
export const DELETE = withDbContextScope(async function DELETE() {
  const access = await activeTenantAdmin();
  if (!("tenantId" in access)) return access.response;

  const previous = await prisma.tenant.findUniqueOrThrow({
    where: { id: access.tenantId },
    select: { heroImageUrl: true },
  });
  await prisma.tenant.update({
    where: { id: access.tenantId },
    data: { heroImageUrl: null },
  });
  await removeHeroImage(previous.heroImageUrl);

  return NextResponse.json({ heroImageUrl: null });
});
