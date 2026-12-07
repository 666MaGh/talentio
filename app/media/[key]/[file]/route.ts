import { readHeroVariant } from "@/lib/hero-image.server";
import { NextRequest, NextResponse } from "next/server";

/**
 * GET /media/<key>/<width>.webp
 *
 * Public: the job board is public. A key is 128 random bits and is only ever
 * stored on the tenant's own row, so the URL is not guessable. Each variant is
 * immutable, so browsers keep it for a year.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ key: string; file: string }> },
) {
  const { key, file } = await params;
  const image = await readHeroVariant(key, file);
  if (!image) {
    return new NextResponse("Not found", { status: 404 });
  }

  return new NextResponse(new Uint8Array(image), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
