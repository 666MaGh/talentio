"use client";

import { DashboardClient } from "@/app/dashboard/DashboardClient";
import { useDemoStore } from "@/components/demo/demo-store";
import type { ComponentProps } from "react";

/** The dashboard, showing the stages the visitor has moved applications to. */
export default function DemoDashboard(
  props: Omit<ComponentProps<typeof DashboardClient>, "demo">,
) {
  const { stageOf } = useDemoStore();
  return (
    <DashboardClient
      {...props}
      demo
      recentApplications={props.recentApplications.map((a) => ({
        ...a,
        stage: stageOf(a.id, a.stage),
      }))}
    />
  );
}
