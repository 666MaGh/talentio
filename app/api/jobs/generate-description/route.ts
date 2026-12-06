import { auth } from "@/lib/auth";
import logger from "@/lib/logger";
import { getOpenRouterKey, getOpenRouterModel } from "@/lib/llm-billing";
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
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const active = await getActiveTenant();
  if (!active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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

  const reqs = Array.isArray(requirements)
    ? (requirements as { text?: string; kind?: string }[])
        .filter((r) => r.text?.trim())
        .map((r) => `${r.kind === "NICE" ? "(Nice to have)" : "(Must have)"} ${r.text}`)
        .join("\n")
    : "";

  // Use the passed tone or fall back to the tenant's stored tone
  let tone = typeof toneDescription === "string" && toneDescription.trim()
    ? `Write in the following tone/voice:\n${toneDescription.trim()}`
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

  const model = await getOpenRouterModel();
  const openRouterUrl = `${process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1"}/chat/completions`;

  const systemPrompt = `You are a recruitment ad copywriter. You write job descriptions that attract great candidates.

You respond with valid HTML only — no markdown, no explanation. The HTML must be suitable for a WYSIWYG editor's innerHTML: use <p>, <ul>/<li>, <strong> and <br> tags. Start with a compelling paragraph about the role, then a "What you will do" section with bullet points, then a "What we are looking for" section with bullet points, and end with a "Why join us" sentence or paragraph.

${tone}

Keep the total length under 800 words. Do not wrap the HTML in a code block or markdown fence.`;

  const userPrompt = `Job title: ${title.trim()}${reqs ? `\n\nRequirements:\n${reqs}` : ""}`;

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

    return NextResponse.json({ description: content });
  } catch (error) {
    logger.error({ error }, "AI: ad generation error");
    return NextResponse.json(
      { error: "AI generation failed. Please try again." },
      { status: 502 },
    );
  }
}