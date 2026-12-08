import { withDbContextScope } from "@/lib/db-context";
import { prisma } from "@/lib/prisma";
import { getActiveTenant, setActiveTenant } from "@/lib/tenant";
import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/tenant  { tenantId }
 *
 * Sets the active organisation. Membership is verified server-side, so a caller
 * cannot move themselves into a tenant they do not belong to.
 */
export const POST = withDbContextScope(async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const tenantId = (body as { tenantId?: string } | null)?.tenantId;
  if (!tenantId) {
    return NextResponse.json({ error: "tenantId is required" }, { status: 400 });
  }

  const ok = await setActiveTenant(tenantId);
  if (!ok) {
    return NextResponse.json(
      { error: "You are not a member of that organisation" },
      { status: 403 },
    );
  }

  return NextResponse.json({ ok: true });
});

/** A logo has to stay small: it is read on every page render. */
const MAX_LOGO_CHARS = 700_000; // ~512 KB of image data
const LOGO_DATA_URL = /^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=\s]+$/;

/**
 * PATCH /api/tenant  { name?, primaryColor?, logoDataUrl? }
 *
 * Branding for the active organisation. Owner only: the company's name, logo
 * and colour are the owner's to set. The owner can of course also work as a
 * recruiter — this is a permission, not a separate mode.
 */
export const PATCH = withDbContextScope(async function PATCH(req: NextRequest) {
  const active = await getActiveTenant();
  if (!active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (active.membership.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const {
    name,
    primaryColor,
    logoDataUrl,
    heroHeadline,
    companyDescription,
    toneDescription,
  } = body as {
    name?: unknown;
    primaryColor?: unknown;
    logoDataUrl?: unknown;
    heroHeadline?: unknown;
    companyDescription?: unknown;
    toneDescription?: unknown;
  };

  const data: Record<string, unknown> = {};

  if (name !== undefined) {
    if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 80) {
      return NextResponse.json(
        { error: "Name must be between 2 and 80 characters" },
        { status: 400 },
      );
    }
    data.name = name.trim();
  }

  if (primaryColor !== undefined) {
    if (primaryColor === null || primaryColor === "") {
      data.primaryColor = null;
    } else if (
      typeof primaryColor === "string" &&
      /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(primaryColor.trim())
    ) {
      data.primaryColor = primaryColor.trim().toUpperCase();
    } else {
      return NextResponse.json(
        { error: "Colour must be a hex value like #2563eb" },
        { status: 400 },
      );
    }
  }

  if (logoDataUrl !== undefined) {
    if (logoDataUrl === null || logoDataUrl === "") {
      data.logoUrl = null;
    } else if (
      typeof logoDataUrl === "string" &&
      logoDataUrl.length <= MAX_LOGO_CHARS &&
      LOGO_DATA_URL.test(logoDataUrl)
    ) {
      data.logoUrl = logoDataUrl;
    } else {
      return NextResponse.json(
        { error: "Logo must be a PNG, JPEG, WebP, GIF or SVG under ~500 KB" },
        { status: 400 },
      );
    }
  }

  if (heroHeadline !== undefined) {
    if (typeof heroHeadline !== "string" || heroHeadline.length > 400) {
      return NextResponse.json(
        { error: "Board headline must be under 400 characters" },
        { status: 400 },
      );
    }
    data.heroHeadline = heroHeadline.trim() ? heroHeadline : null;
  }

  if (companyDescription !== undefined) {
    if (typeof companyDescription !== "string" || companyDescription.length > 5_000) {
      return NextResponse.json(
        { error: "Company description must be under 5,000 characters" },
        { status: 400 },
      );
    }
    data.companyDescription = companyDescription;
  }

  if (toneDescription !== undefined) {
    if (typeof toneDescription !== "string" || toneDescription.length > 2_000) {
      return NextResponse.json(
        { error: "Tone description must be under 2,000 characters" },
        { status: 400 },
      );
    }
    data.toneDescription = toneDescription;
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
  }

  const updated = await prisma.tenant.update({
    where: { id: active.tenant.id },
    data,
    select: { id: true, name: true, slug: true, primaryColor: true, logoUrl: true, heroImageUrl: true, heroHeadline: true, companyDescription: true, toneDescription: true },
  });

  return NextResponse.json(updated);
});