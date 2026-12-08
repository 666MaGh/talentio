import { withDbContextScope } from "@/lib/db-context";
import PageHeader from "@/components/layout/page-header";
import { COMPANY_NAME } from "@/lib/brand";
import { rejectionTemplate } from "@/lib/message-layout";
import { requirePageTenant } from "@/lib/page-guard";
import { prisma } from "@/lib/prisma";
import { loadTodos } from "@/lib/todos";
import ReplyNotifyToggle from "./ReplyNotifyToggle";
import TodoList from "./TodoList";

export default withDbContextScope(async function TodoPage() {
  const { session, active } = await requirePageTenant();
  const isAdmin = active.membership.role === "ADMIN";
  const todos = await loadTodos({
    tenantId: active.tenant.id,
    ownerId: isAdmin ? undefined : session.user?.id,
  });

  const membership = session.user?.id
    ? await prisma.membership.findUnique({
        where: {
          tenantId_userId: { tenantId: active.tenant.id, userId: session.user.id },
        },
        select: { notifyOnReply: true },
      })
    : null;

  return (
    <div className="min-h-[89vh] bg-background">
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
        <PageHeader
          title="To-do"
          description="Mail that has not gone out and decisions that are waiting. Doing the thing removes it from the list."
        />
        <ReplyNotifyToggle initial={membership?.notifyOnReply ?? true} />
        <TodoList
          todos={todos}
          template={rejectionTemplate(active.tenant.name ?? COMPANY_NAME)}
        />
      </main>
    </div>
  );
});
