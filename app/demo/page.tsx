import DemoDashboard from "@/components/demo/demo-dashboard";
import { loadDashboardData } from "@/lib/dashboard-data";
import { getDemoTenant } from "@/lib/demo";
import { notFound } from "next/navigation";

export const metadata = {
  title: "Demo — Dashboard",
};

/**
 * The recruiter dashboard for the demo organisation, rendered read-only. It
 * reuses the signed-in dashboard's component and data, so it cannot drift from
 * what a recruiter really sees.
 */
export default async function DemoDashboardPage() {
  const tenant = await getDemoTenant();
  if (!tenant) notFound();

  const data = await loadDashboardData(tenant.id);

  return (
    <DemoDashboard
      {...data}
      role={undefined}
      isSuperAdmin={false}
      tenantSlug={tenant.slug}
    />
  );
}
