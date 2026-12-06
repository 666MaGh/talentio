import { prisma } from "@/lib/prisma";
import { computeTodos, type Todo } from "@/lib/todo-rules";

export * from "@/lib/todo-rules";

/**
 * The to-dos the signed-in Recruiter owns. `ownerId` limits the result to
 * listings that recruiter created; an admin passes none and sees the whole
 * organisation.
 */
export async function loadTodos(input: {
  tenantId: string;
  ownerId?: string;
  now?: Date;
}): Promise<Todo[]> {
  const rows = await prisma.application.findMany({
    where: {
      tenantId: input.tenantId,
      ...(input.ownerId ? { job: { is: { createdById: input.ownerId } } } : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      stage: true,
      jobId: true,
      job: { select: { title: true } },
      appliedAt: true,
      stageChangedAt: true,
      emailOptOut: true,
      emailLogs: { select: { type: true } },
      todoDismissals: { select: { kind: true } },
      messages: {
        where: { direction: "IN", readAt: null },
        orderBy: { createdAt: "asc" },
        take: 1,
        select: { createdAt: true },
      },
    },
  });

  return computeTodos(
    rows.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      stage: row.stage,
      jobId: row.jobId,
      jobTitle: row.job?.title ?? null,
      appliedAt: row.appliedAt,
      stageChangedAt: row.stageChangedAt,
      emailOptOut: row.emailOptOut,
      sentMail: row.emailLogs.map((log) => log.type),
      dismissed: row.todoDismissals.map((d) => d.kind),
      unreadSince: row.messages[0]?.createdAt ?? null,
    })),
    input.now ?? new Date(),
  );
}
