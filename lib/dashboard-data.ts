import { MICRO, monthUsage, getPlatformSettings, resolvePricing } from "@/lib/llm-billing";
import { prisma } from "@/lib/prisma";

/**
 * Everything the dashboard shows for one organisation. The demo organisation
 * goes through this too, so the demo cannot show numbers the product does not.
 */
export async function loadDashboardData(
  tenantId: string,
  options?: { ownerId?: string },
) {
  const now = new Date();


  const [jobCount, applicationCount, evaluationCount, scoreStats, recentApplications, dailyData] = await Promise.all([
    prisma.job.count({ where: { tenantId } }),
    prisma.application.count({ where: { tenantId } }),
    prisma.evaluation.count({ where: { tenantId } }),
    prisma.evaluation.aggregate({ where: { tenantId }, _avg: { score: true } }),
    prisma.application.findMany({
      where: {
        tenantId,
        // A recruiter who does not own every job sees only their own
        // applicants' names; the counts above stay organisation-wide numbers.
        ...(options?.ownerId
          ? { job: { is: { createdById: options.ownerId } } }
          : {}),
      },
      orderBy: { appliedAt: "desc" },
      take: 8,
      select: {
        id: true,
        name: true,
        appliedAt: true,
        stage: true,
        job: { select: { id: true, title: true } },
        evaluation: { select: { score: true } },
      },
    }),
    // Applications grouped by day over the last 30 days
    prisma.application.findMany({
      where: {
        tenantId,
        appliedAt: { gte: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000) },
      },
      select: { appliedAt: true },
    }),
  ]);

  // Build daily counts for the chart
  const dayCounts = new Map<string, number>();
  for (const app of dailyData) {
    const day = app.appliedAt.toISOString().split("T")[0];
    dayCounts.set(day, (dayCounts.get(day) ?? 0) + 1);
  }
  // Fill in all 30 days (zero for days with no applications)
  const chartData: { date: string; applications: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().split("T")[0];
    chartData.push({ date: key, applications: dayCounts.get(key) ?? 0 });
  }

  const llmUsage = await monthUsage(tenantId);
  const platformSettings = await getPlatformSettings();
  const pricing = resolvePricing(
    await prisma.tenant.findUniqueOrThrow({
      where: { id: tenantId },
      select: { llmMultiplier: true, llmCapMicroUsd: true },
    }),
    platformSettings,
  );

  const isOpenRouter = (process.env.AI_PROVIDER ?? "mock").toLowerCase() === "openrouter";

  return {
    jobCount,
    applicationCount,
    evaluationCount,
    averageScore:
      scoreStats._avg.score === null
        ? null
        : Math.round(scoreStats._avg.score),
    aiBilledUsd: isOpenRouter ? llmUsage.billedMicroUsd / MICRO : 0,
    aiCapUsd: pricing.capMicroUsd / MICRO,
    isAiEnabled: isOpenRouter,
    chartData,
    recentApplications: recentApplications.map((app) => ({
      id: app.id,
      jobId: app.job?.id ?? "",
      name: app.name,
      jobTitle: app.job?.title ?? "Unknown",
      stage: app.stage,
      score: app.evaluation?.score ?? null,
      appliedAt: app.appliedAt.toISOString(),
    })),
  };
}
