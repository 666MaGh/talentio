import { inngest } from "@/lib/inngest";
import logger from "@/lib/logger";
import { analyzeApplication, purgeExpiredApplications } from "@/lib/queue";
import { NextResponse } from "next/server";
import { serve } from "inngest/next";

const handlers = serve({
  client: inngest,
  functions: [analyzeApplication, purgeExpiredApplications],
});

// Inngest cannot verify a sender without INNGEST_SIGNING_KEY: an unsigned
// endpoint accepts fabricated events, which here means re-running scoring
// with deletion of existing Evaluations and purging expired Applications.
// The local dev server runs without a key by design, production must not.
async function guard(
  request: Parameters<typeof handlers>[0],
  context: Parameters<typeof handlers>[1],
) {
  if (process.env.NODE_ENV === "production" && !process.env.INNGEST_SIGNING_KEY) {
    logger.error("Inngest: INNGEST_SIGNING_KEY is not set; refusing to serve");
    return NextResponse.json(
      { error: "Inngest signing key is not configured" },
      { status: 503 },
    );
  }
  return handlers(request, context);
}

export { guard as GET, guard as POST, guard as PUT };
