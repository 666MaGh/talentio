import { processInboundMail, type InboundEvent } from "@/lib/inbound-email";
import { inboundDeps } from "@/lib/inbound-mail.server";
import logger from "@/lib/logger";
import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";

/**
 * Where the provider reports a mail that arrived at a reply address. The
 * request is checked against RESEND_WEBHOOK_SECRET before anything is read from
 * it. Only a failed fetch answers with an error, so the provider tries again;
 * mail for an address that is not ours is acknowledged and dropped.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  const key = process.env.RESEND_API_KEY;
  if (!secret || !key) {
    return NextResponse.json({ error: "Inbound mail is not configured" }, { status: 503 });
  }

  const payload = await req.text();
  const resend = new Resend(key);

  let event: { type?: string; data?: unknown };
  try {
    event = resend.webhooks.verify({
      payload,
      headers: {
        id: req.headers.get("svix-id") ?? req.headers.get("webhook-id") ?? "",
        timestamp:
          req.headers.get("svix-timestamp") ?? req.headers.get("webhook-timestamp") ?? "",
        signature:
          req.headers.get("svix-signature") ?? req.headers.get("webhook-signature") ?? "",
      },
      webhookSecret: secret,
    }) as { type?: string; data?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  if (event.type !== "email.received") {
    return NextResponse.json({ status: "ignored" });
  }

  const data = event.data as InboundEvent | undefined;
  if (!data?.email_id) {
    return NextResponse.json({ error: "Malformed event" }, { status: 400 });
  }

  try {
    const outcome = await processInboundMail(data, inboundDeps(resend));
    logger.info({ emailId: data.email_id, outcome }, "Inbound: mail processed");
    if (outcome === "fetch-failed") {
      return NextResponse.json({ error: "Could not fetch the mail" }, { status: 502 });
    }
    return NextResponse.json({ status: outcome });
  } catch (err) {
    logger.error({ emailId: data.email_id, err }, "Inbound: processing failed");
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
