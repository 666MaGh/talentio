import type { Prisma } from "@/generated/client";

export const jobApplicationSelect = {
  id: true,
  title: true,
  description: true,
  location: true,
  salaryRange: true,
  startDate: true,
  createdAt: true,
  requirements: {
    orderBy: { order: "asc" },
    select: {
      id: true,
      text: true,
      kind: true,
      interpretation: true,
      isCondition: true,
      conditionText: true,
    },
  },
  screeningQuestions: {
    orderBy: { order: "asc" },
    select: {
      id: true,
      text: true,
      type: true,
      options: {
        orderBy: { order: "asc" },
        select: { id: true, text: true },
      },
    },
  },
} satisfies Prisma.JobSelect;
