import { withDbContextScope } from "@/lib/db-context";
import { MICRO, getPlatformSettings, monthUsage, resolvePricing } from "@/lib/llm-billing";
import { requirePageTenant } from "@/lib/page-guard";
import { prisma } from "@/lib/prisma";
import { isSuperAdminEmail } from "@/lib/super-admin";
import { redirect } from "next/navigation";
import AdminPanel from "./AdminPanel";

const DEFAULTS: Record<string, string> = { RETENTION_DAYS: "90" };

export default withDbContextScope(async function AdminPage() {
  // The owner role lives on the membership, not on the user row: the same
  // person can be a recruiter in another tenant. Branding, team and data
  // settings belong to the owner; the owner can still work as a recruiter.
  const { session, active } = await requirePageTenant();
  if (active.membership.role !== "ADMIN") redirect("/recruiter");

  const tenantId = active.tenant.id;

  const [memberships, settingRows, stats, templateRows, heroTenant] = await Promise.all([
    prisma.membership.findMany({
      where: { tenantId },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        role: true,
        createdAt: true,
        user: { select: { id: true, email: true } },
      },
    }),
    prisma.setting.findMany({ where: { tenantId } }),
    Promise.all([
      prisma.job.count({ where: { tenantId } }),
      prisma.application.count({ where: { tenantId } }),
      prisma.evaluation.count({ where: { tenantId } }),
    ]),
    prisma.emailTemplate.findMany({ where: { tenantId }, orderBy: { type: "asc" } }),
    prisma.tenant.findUniqueOrThrow({
      where: { id: tenantId },
      select: { heroImageUrl: true },
    }),
  ]);

  const [llmUsage, platformSettings] = await Promise.all([monthUsage(tenantId), getPlatformSettings()]);
  const pricing = resolvePricing(
    await prisma.tenant.findUniqueOrThrow({
      where: { id: tenantId },
      select: { llmMultiplier: true, llmCapMicroUsd: true },
    }),
    platformSettings,
  );

  const settings: Record<string, string> = { ...DEFAULTS };
  for (const row of settingRows) settings[row.key] = row.value;

  const [jobCount, applicationCount, evaluationCount] = stats;

  const templates = Object.fromEntries(
    templateRows.map((t) => [t.type, { subject: t.subject, body: t.body }]),
  );

  const users = memberships
    .map((m) => ({
      id: m.user.id,
      email: m.user.email,
      role: m.role,
      createdAt: m.createdAt,
    }))
    // The settings screen must not offer to remove the person using it.
    .filter((u) => u.id !== session.user!.id);

  return (
    <AdminPanel
      currentUserId={session.user.id}
      tenant={{
        name: active.tenant.name,
        slug: active.tenant.slug,
        primaryColor: active.tenant.primaryColor,
        logoUrl: active.tenant.logoUrl,
        heroHeadline: active.tenant.heroHeadline ?? "",
        heroImageUrl: heroTenant.heroImageUrl,
        companyDescription: active.tenant.companyDescription ?? "",
        toneDescription: active.tenant.toneDescription ?? "",
      }}
      isSuperAdmin={isSuperAdminEmail(session.user.email)}
      aiUsage={{
        enabled: (process.env.AI_PROVIDER ?? "mock").toLowerCase() === "openrouter",
        calls: llmUsage.calls,
        tokens: llmUsage.tokens,
        billedUsd: llmUsage.billedMicroUsd / MICRO,
        capUsd: pricing.capMicroUsd / MICRO,
      }}
      initialUsers={users}
      initialSettings={settings}
      initialTemplates={templates}
      stats={{ jobCount, applicationCount, evaluationCount }}
    />
  );
});