import logger from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { decryptSecret, encryptSecret } from "@/lib/secret";

/**
 * Pay-as-you-go billing for LLM calls.
 *
 * Every OpenRouter call is logged with the cost OpenRouter reports. What the
 * tenant owes is that cost times a multiplier (platform default, overridable
 * per tenant). A monthly cap on the billed amount stops a tenant's calls once
 * reached. Money is integer micro-USD throughout (1 USD = 1_000_000).
 *
 * The cap is checked before a call, so a single call can overshoot it by its
 * own cost. There is no payment integration: this produces the numbers an
 * invoice is built from.
 */

export const MICRO = 1_000_000;

export const PLATFORM_KEYS = {
  OPENROUTER_API_KEY: "OPENROUTER_API_KEY",
  OPENROUTER_MODEL: "OPENROUTER_MODEL",
  PAYG_DEFAULT_MULTIPLIER: "PAYG_DEFAULT_MULTIPLIER",
  PAYG_DEFAULT_CAP_USD: "PAYG_DEFAULT_CAP_USD",
} as const;

const FALLBACK_MULTIPLIER = 5;
const FALLBACK_CAP_USD = 10;
const FALLBACK_MODEL = "openai/gpt-4o-mini";

export function fmtUsd(micro: number): string {
  return `$${(micro / MICRO).toFixed(micro >= 10 * MICRO ? 2 : 4)}`;
}

/** Thrown when a tenant has used up its monthly allowance. */
export class LlmBlockedError extends Error {
  constructor(
    public readonly tenantId: string,
    public readonly billedMicroUsd: number,
    public readonly capMicroUsd: number,
  ) {
    super(
      `AI usage limit reached for this month (${fmtUsd(billedMicroUsd)} of ${fmtUsd(capMicroUsd)}). Ask the platform owner to raise it.`,
    );
    this.name = "LlmBlockedError";
  }
}

/** First instant of the current calendar month, UTC. */
export function monthStart(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

export async function getPlatformSettings(): Promise<Record<string, string>> {
  const rows = await prisma.platformSetting.findMany();
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export async function setPlatformSetting(key: string, value: string) {
  await prisma.platformSetting.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  });
}

export async function clearPlatformSetting(key: string) {
  await prisma.platformSetting.deleteMany({ where: { key } });
}

export async function setOpenRouterKey(plain: string) {
  await setPlatformSetting(PLATFORM_KEYS.OPENROUTER_API_KEY, encryptSecret(plain));
}

/**
 * The key a call should use: the one a super admin saved in the UI, falling
 * back to the OPENROUTER_API_KEY environment variable.
 */
export async function getOpenRouterKey(): Promise<string | null> {
  try {
    const row = await prisma.platformSetting.findUnique({
      where: { key: PLATFORM_KEYS.OPENROUTER_API_KEY },
    });
    if (row) {
      const plain = decryptSecret(row.value);
      if (plain) return plain;
      logger.error("LLM: stored OpenRouter key cannot be decrypted (AUTH_SECRET changed?)");
    }
  } catch (error) {
    logger.warn({ error }, "LLM: could not read stored OpenRouter key, using environment");
  }
  return process.env.OPENROUTER_API_KEY || null;
}

export async function getOpenRouterModel(): Promise<string> {
  try {
    const row = await prisma.platformSetting.findUnique({
      where: { key: PLATFORM_KEYS.OPENROUTER_MODEL },
    });
    if (row?.value) return row.value;
  } catch {
    /* fall through to environment */
  }
  return process.env.OPENROUTER_MODEL ?? FALLBACK_MODEL;
}

export interface TenantPricing {
  multiplier: number;
  capMicroUsd: number;
  multiplierIsDefault: boolean;
  capIsDefault: boolean;
}

export function resolvePricing(
  tenant: { llmMultiplier: number | null; llmCapMicroUsd: bigint | null },
  platform: Record<string, string>,
): TenantPricing {
  const defMult = Number(platform[PLATFORM_KEYS.PAYG_DEFAULT_MULTIPLIER]);
  const defCap = Number(platform[PLATFORM_KEYS.PAYG_DEFAULT_CAP_USD]);
  const platformMultiplier =
    platform[PLATFORM_KEYS.PAYG_DEFAULT_MULTIPLIER] !== undefined && Number.isFinite(defMult) && defMult > 0
      ? defMult
      : FALLBACK_MULTIPLIER;
  const platformCap =
    platform[PLATFORM_KEYS.PAYG_DEFAULT_CAP_USD] !== undefined && Number.isFinite(defCap) && defCap >= 0
      ? defCap
      : FALLBACK_CAP_USD;
  return {
    multiplier: tenant.llmMultiplier ?? platformMultiplier,
    capMicroUsd:
      tenant.llmCapMicroUsd !== null ? Number(tenant.llmCapMicroUsd) : Math.round(platformCap * MICRO),
    multiplierIsDefault: tenant.llmMultiplier === null,
    capIsDefault: tenant.llmCapMicroUsd === null,
  };
}

/** Billed and raw cost for a tenant since the start of the month. */
export async function monthUsage(tenantId: string) {
  const agg = await prisma.llmUsage.aggregate({
    where: { tenantId, createdAt: { gte: monthStart() } },
    _sum: { billedMicroUsd: true, costMicroUsd: true, promptTokens: true, completionTokens: true },
    _count: true,
  });
  return {
    billedMicroUsd: Number(agg._sum.billedMicroUsd ?? 0),
    costMicroUsd: Number(agg._sum.costMicroUsd ?? 0),
    tokens: (agg._sum.promptTokens ?? 0) + (agg._sum.completionTokens ?? 0),
    calls: agg._count,
  };
}

/** Throws LlmBlockedError when the tenant has reached its monthly cap. Returns the multiplier to apply. */
export async function assertWithinCap(tenantId: string): Promise<{ multiplier: number }> {
  const [tenant, platform, used] = await Promise.all([
    prisma.tenant.findUniqueOrThrow({
      where: { id: tenantId },
      select: { llmMultiplier: true, llmCapMicroUsd: true },
    }),
    getPlatformSettings(),
    monthUsage(tenantId),
  ]);
  const pricing = resolvePricing(tenant, platform);
  if (used.billedMicroUsd >= pricing.capMicroUsd) {
    throw new LlmBlockedError(tenantId, used.billedMicroUsd, pricing.capMicroUsd);
  }
  return { multiplier: pricing.multiplier };
}

export async function recordUsage(params: {
  tenantId: string;
  applicationId?: string | null;
  provider: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  /** Provider-reported cost in USD, or undefined if the response had none. */
  costUsd: number | undefined;
  multiplier: number;
}) {
  if (params.costUsd === undefined) {
    // Without a reported cost the call cannot be billed. Record the tokens so
    // the gap is visible rather than silently dropping the row.
    logger.error(
      { tenantId: params.tenantId, model: params.model },
      "LLM: provider response had no usage.cost — recorded with zero cost",
    );
  }
  const costMicro = Math.round((params.costUsd ?? 0) * MICRO);
  const billedMicro = Math.round(costMicro * params.multiplier);
  await prisma.llmUsage.create({
    data: {
      tenantId: params.tenantId,
      applicationId: params.applicationId ?? null,
      provider: params.provider,
      model: params.model,
      promptTokens: params.promptTokens,
      completionTokens: params.completionTokens,
      costMicroUsd: BigInt(costMicro),
      billedMicroUsd: BigInt(billedMicro),
      multiplier: params.multiplier,
    },
  });
}
