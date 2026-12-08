import { withDbContextScope } from "@/lib/db-context";
import {
  MICRO,
  PLATFORM_KEYS,
  getPlatformSettings,
  monthUsage,
  resolvePricing,
} from "@/lib/llm-billing";
import { requirePageSession } from "@/lib/page-guard";
import { prisma } from "@/lib/prisma";
import { isSuperAdminEmail } from "@/lib/super-admin";
import { redirect } from "next/navigation";
import PlatformPanel, { type TenantRow } from "./PlatformPanel";

export default withDbContextScope(async function PlatformPage() {
  // A platform admin may belong to no organisation, so this page needs a
  // session but not an active tenant.
  const session = await requirePageSession();
  if (!isSuperAdminEmail(session.user?.email)) redirect("/admin");

  const [settings, tenants] = await Promise.all([
    getPlatformSettings(),
    prisma.tenant.findMany({
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, slug: true, llmMultiplier: true, llmCapMicroUsd: true },
    }),
  ]);

  const rows: TenantRow[] = await Promise.all(
    tenants.map(async (t) => {
      const [usage, pricing] = [await monthUsage(t.id), resolvePricing(t, settings)];
      return {
        id: t.id,
        name: t.name,
        slug: t.slug,
        multiplier: t.llmMultiplier,
        capUsd: t.llmCapMicroUsd === null ? null : Number(t.llmCapMicroUsd) / MICRO,
        effectiveMultiplier: pricing.multiplier,
        effectiveCapUsd: pricing.capMicroUsd / MICRO,
        calls: usage.calls,
        tokens: usage.tokens,
        costUsd: usage.costMicroUsd / MICRO,
        billedUsd: usage.billedMicroUsd / MICRO,
      };
    }),
  );

  return (
    <PlatformPanel
      initial={{
        keyStored: Boolean(settings[PLATFORM_KEYS.OPENROUTER_API_KEY]),
        keyFromEnv: Boolean(process.env.OPENROUTER_API_KEY),
        aiProvider: (process.env.AI_PROVIDER ?? "mock").toLowerCase(),
        model: settings[PLATFORM_KEYS.OPENROUTER_MODEL] ?? "",
        defaultMultiplier: settings[PLATFORM_KEYS.PAYG_DEFAULT_MULTIPLIER] ?? "",
        defaultCapUsd: settings[PLATFORM_KEYS.PAYG_DEFAULT_CAP_USD] ?? "",
      }}
      tenants={rows}
    />
  );
});
