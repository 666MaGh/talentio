import logger from "@/lib/logger";
import {
  PLATFORM_KEYS,
  clearPlatformSetting,
  getPlatformSettings,
  setOpenRouterKey,
  setPlatformSetting,
} from "@/lib/llm-billing";
import { getSuperAdminSession } from "@/lib/super-admin";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

/** Platform-wide LLM settings. Super admin only: this holds the paid key. */

export async function GET() {
  if (!(await getSuperAdminSession())) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const s = await getPlatformSettings();
  return NextResponse.json({
    keyStored: Boolean(s[PLATFORM_KEYS.OPENROUTER_API_KEY]),
    keyFromEnv: Boolean(process.env.OPENROUTER_API_KEY),
    model: s[PLATFORM_KEYS.OPENROUTER_MODEL] ?? "",
    defaultMultiplier: s[PLATFORM_KEYS.PAYG_DEFAULT_MULTIPLIER] ?? "",
    defaultCapUsd: s[PLATFORM_KEYS.PAYG_DEFAULT_CAP_USD] ?? "",
  });
}

const schema = z.object({
  /** A new key to store. Empty string removes the stored key. Omit to leave it alone. */
  apiKey: z.string().trim().max(500).optional(),
  model: z.string().trim().max(200).optional(),
  defaultMultiplier: z.coerce.number().min(1).max(1000).optional(),
  defaultCapUsd: z.coerce.number().min(0).max(1_000_000).optional(),
});

export async function PUT(req: NextRequest) {
  const session = await getSuperAdminSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }
  const { apiKey, model, defaultMultiplier, defaultCapUsd } = parsed.data;

  if (apiKey !== undefined) {
    if (apiKey === "") await clearPlatformSetting(PLATFORM_KEYS.OPENROUTER_API_KEY);
    else await setOpenRouterKey(apiKey);
    // Log that the key changed, never the key itself.
    logger.warn({ by: session.user?.email, cleared: apiKey === "" }, "Platform: OpenRouter key changed");
  }
  if (model !== undefined) {
    if (model === "") await clearPlatformSetting(PLATFORM_KEYS.OPENROUTER_MODEL);
    else await setPlatformSetting(PLATFORM_KEYS.OPENROUTER_MODEL, model);
  }
  if (defaultMultiplier !== undefined) {
    await setPlatformSetting(PLATFORM_KEYS.PAYG_DEFAULT_MULTIPLIER, String(defaultMultiplier));
  }
  if (defaultCapUsd !== undefined) {
    await setPlatformSetting(PLATFORM_KEYS.PAYG_DEFAULT_CAP_USD, String(defaultCapUsd));
  }

  return NextResponse.json({ ok: true });
}
