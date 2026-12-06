"use client";

import { useDemoMessageAdapter } from "@/components/demo/use-demo-messages";
import { useDemoStore } from "@/components/demo/demo-store";
import Board, {
  type BoardActions,
  type BoardApplication,
} from "@/app/recruiter/jobs/[jobId]/Board";
import type { DemoStarts } from "@/lib/demo-data";
import type { StageValue } from "@/lib/stages";
import { useCallback, useMemo } from "react";

/** Where the demo keeps an applicant: their own page, optionally on a tab. */
export function demoApplicantHref(id: string, tab?: "cv" | "cover-letter"): string {
  return `/demo/applications/${id}${tab ? `?tab=${tab}` : ""}`;
}

/**
 * The real Board, with its actions pointed at the visitor's own browser.
 * Stages the visitor moved are laid over the seeded data once the page has
 * mounted, so the first render matches the server's.
 */
export default function DemoBoard({
  jobId,
  applications,
  starts,
}: {
  jobId: string;
  applications: BoardApplication[];
  /** Messages drafted on the server with the code the real app sends from. */
  starts: DemoStarts;
}) {
  const { hydrated, resetCount, stageOf, setStage } = useDemoStore();

  const merged = useMemo(
    () =>
      applications.map((a) => ({
        ...a,
        stage: stageOf(a.id, a.stage) as StageValue,
      })),
    [applications, stageOf],
  );

  const emailOf = useCallback(
    (id: string) => applications.find((a) => a.id === id)?.email ?? "",
    [applications],
  );
  const adapter = useDemoMessageAdapter(starts, emailOf);

  const actions = useMemo<BoardActions>(
    () => ({
      move: (id, stage) => setStage(id, stage),
      messages: adapter,
      messageNote: "Demo: nothing is actually delivered.",
      detailHref: demoApplicantHref,
    }),
    [adapter, setStage],
  );

  return (
    <Board
      key={`${hydrated}-${resetCount}`}
      jobId={jobId}
      applications={merged}
      actions={actions}
    />
  );
}
