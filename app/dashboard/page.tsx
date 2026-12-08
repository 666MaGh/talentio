import { withDbContextScope } from "@/lib/db-context";
import { loadDashboardData } from "@/lib/dashboard-data";
import { requirePageTenant } from "@/lib/page-guard";
import { loadTodos } from "@/lib/todos";
import { DashboardClient } from "./DashboardClient";

export default withDbContextScope(async function DashboardPage() {
  const { session, active } = await requirePageTenant();
  const isAdmin = active.membership.role === "ADMIN";
  const data = await loadDashboardData(
    active.tenant.id,
    isAdmin ? undefined : { ownerId: session.user?.id },
  );
  const todos = await loadTodos({
    tenantId: active.tenant.id,
    ownerId: isAdmin ? undefined : session.user?.id,
  });
  const reviewCount = todos.filter((todo) => todo.kind === "REVIEW_NEW").length;
  const replyCount = todos.filter((todo) => todo.kind === "REPLY").length;

  return (
    <DashboardClient
      {...data}
      reviewCount={reviewCount}
      replyCount={replyCount}
      role={active.membership.role}
      isSuperAdmin={active.membership.role === "ADMIN"}
      tenantSlug={active.tenant.slug}
    />
  );
});
