import { withDbContextScope } from "@/lib/db-context";
import { auth } from "@/lib/auth";
import { isDemoTenantId } from "@/lib/demo";
import { DEMO_READ_ONLY_MESSAGE } from "@/lib/demo-account";
import {
  assertWithinCap,
  getOpenRouterKey,
  getOpenRouterModel,
  LlmBlockedError,
  recordUsage,
} from "@/lib/llm-billing";
import logger from "@/lib/logger";
import { consumeRateLimit } from "@/lib/rate-limit";
import { sanitizeRichText } from "@/lib/sanitize-html";
import { getActiveTenant } from "@/lib/tenant";
import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/jobs/generate-description
 *
 * Uses the configured AI provider (OpenRouter) to generate a job description
 * from a title, requirements and optional tone description. The result is a
 * suggested draft — it is never published automatically. The call is metered
 * against the tenant's monthly cap.
 */
const GENERATION_RATE_LIMIT = 10;
const GENERATION_WINDOW_MS = 60 * 60 * 1000;
const MAX_TITLE_CHARS = 200;
const MAX_REQUIREMENTS = 20;
const MAX_REQUIREMENT_CHARS = 500;
const MAX_TONE_CHARS = 2000;

export const POST = withDbContextScope(async function POST(req: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const active = await getActiveTenant();
  if (!active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (active.tenant.isTrial) {
    return NextResponse.json({ error: "AI features are unavailable in trial workspaces." }, { status: 403 });
  }

  if (await isDemoTenantId(active.tenant.id)) {
    return NextResponse.json({ error: DEMO_READ_ONLY_MESSAGE }, { status: 403 });
  }

  const limit = consumeRateLimit(
    "generate-description",
    active.tenant.id,
    GENERATION_RATE_LIMIT,
    GENERATION_WINDOW_MS,
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many AI drafts. Try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }

  const provider = (process.env.AI_PROVIDER ?? "mock").toLowerCase();
  if (provider !== "openrouter") {
    return NextResponse.json(
      { error: "AI ad assist requires OpenRouter to be enabled" },
      { status: 400 },
    );
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const { title, requirements, toneDescription } = body as {
    title?: unknown;
    requirements?: unknown;
    toneDescription?: unknown;
  };

  if (typeof title !== "string" || !title.trim()) {
    return NextResponse.json({ error: "Job title is required" }, { status: 400 });
  }
  if (title.length > MAX_TITLE_CHARS) {
    return NextResponse.json({ error: "Job title is too long" }, { status: 400 });
  }

  const reqs = Array.isArray(requirements)
    ? (requirements as { text?: string; kind?: string }[])
        .filter((r): r is { text: string; kind?: string } =>
          typeof r.text === "string" && Boolean(r.text.trim()),
        )
        .slice(0, MAX_REQUIREMENTS)
        .map(
          (r) =>
            `${r.kind === "NICE" ? "(Nice to have)" : "(Must have)"} ${r.text.slice(0, MAX_REQUIREMENT_CHARS)}`,
        )
        .join("\n")
    : "";

  // Use the passed tone or fall back to the tenant's stored tone
  let tone = typeof toneDescription === "string" && toneDescription.trim()
    ? `Write in the following tone/voice:\n${toneDescription.trim().slice(0, MAX_TONE_CHARS)}`
    : "";

  if (!tone) {
    try {
      const { prisma } = await import("@/lib/prisma");
      const t = await prisma.tenant.findUnique({
        where: { id: active.tenant.id },
        select: { toneDescription: true },
      });
      if (t?.toneDescription?.trim()) {
        tone = `Write in the following tone/voice:\n${t.toneDescription.trim()}`;
      }
    } catch { /* ignore */ }
  }

  if (!tone) {
    tone = "Write in a professional, clear tone.";
  }

  const apiKey = await getOpenRouterKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: "No OpenRouter key configured. A super admin can add one under Admin → Platform." },
      { status: 400 },
    );
  }

  let multiplier = 1;
  try {
    ({ multiplier } = await assertWithinCap(active.tenant.id));
  } catch (error) {
    if (error instanceof LlmBlockedError) {
      return NextResponse.json({ error: error.message }, { status: 402 });
    }
    throw error;
  }

  const model = await getOpenRouterModel();
  const openRouterUrl = `${process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1"}/chat/completions`;

  const systemPrompt = `You are a recruitment ad copywriter. You write job descriptions that attract great candidates.

You respond with valid HTML only — no markdown, no explanation. The HTML must be suitable for a WYSIWYG editor's innerHTML: use <p>, <ul>/<li>, <strong> and <br> tags. Start with a compelling paragraph about the role, then a "What you will do" section with bullet points, then a "What we are looking for" section with bullet points, and end with a "Why join us" sentence or paragraph.

Keep the total length under 800 words. Do not wrap the HTML in a code block or markdown fence.`;

  const userPrompt = `Job title: ${title.trim()}${reqs ? `\n\nRequirements:\n${reqs}` : ""}${tone ? `\n\nTone guidelines:\n${tone}` : ""}`;

  logger.info(
    { provider: "openrouter", model, endpoint: openRouterUrl },
    "AI: generating job description",
  );

  try {
    const res = await fetch(openRouterUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "HTTP-Referer": process.env.APP_URL ?? "http://localhost:3000",
        "X-Title": "Talentio",
      },
      body: JSON.stringify({
        model,
        // Ask OpenRouter to report tokens and the cost it charged, for billing.
        usage: { include: true },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      logger.error(
        { provider: "openrouter", model, status: res.status, body: errBody.slice(0, 300) },
        "AI: ad generation failed",
      );
      return NextResponse.json(
        { error: "AI generation failed. Please try again." },
        { status: 502 },
      );
    }

    const data = await res.json();
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new Error("Empty response from OpenRouter");

    const rawCost = data.usage?.cost;
    const costUsd =
      typeof rawCost === "number" && Number.isFinite(rawCost) && rawCost >= 0
        ? rawCost
        : undefined;
    await recordUsage({
      tenantId: active.tenant.id,
      provider: "openrouter",
      model,
      promptTokens: Number(data.usage?.prompt_tokens ?? 0),
      completionTokens: Number(data.usage?.completion_tokens ?? 0),
      costUsd,
      multiplier,
    });

    return NextResponse.json({ description: sanitizeRichText(content) });
  } catch (error) {
    logger.error({ error }, "AI: ad generation error");
    return NextResponse.json(
      { error: "AI generation failed. Please try again." },
      { status: 502 },
    );
  }
});