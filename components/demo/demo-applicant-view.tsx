"use client";

import type { BoardApplication } from "@/app/recruiter/jobs/[jobId]/Board";
import ApplicantView, {
  type ApplicantTab,
} from "@/components/applicants/applicant-view";
import { useDemoMessageAdapter } from "@/components/demo/use-demo-messages";
import { useDemoStore } from "@/components/demo/demo-store";
import type { DemoStarts } from "@/lib/demo-data";
import { STAGE_LABELS, type StageValue } from "@/lib/stages";
import { useCallback, useMemo, type ReactNode } from "react";
import { toast } from "sonner";

export type { ApplicantTab };

/** The applicant page for the demo: changes stay in the visitor's browser. */
export default function DemoApplicantView({
  application,
  jobId,
  starts,
  initialTab,
  cv,
  coverLetter,
}: {
  application: BoardApplication;
  jobId: string | null;
  starts: DemoStarts;
  initialTab: ApplicantTab;
  cv: ReactNode;
  coverLetter: ReactNode;
}) {
  const { stageOf, setStage, messages } = useDemoStore();
  const stage = stageOf(application.id, application.stage) as StageValue;

  const emailOf = useCallback(() => application.email, [application.email]);
  const adapter = useDemoMessageAdapter(starts, emailOf);
  const sent = useMemo(
    () =>
      messages
        .filter((m) => m.applicationId === application.id)
        .reverse(),
    [messages, application.id],
  );

  function move(next: StageValue) {
    if (next === stage) return;
    setStage(application.id, next);
    toast.success(`${application.name} moved to ${STAGE_LABELS[next]}.`);
  }

  return (
    <ApplicantView
      application={application}
      backHref="/demo/applications"
      backLabel="All applications"
      jobHref={jobId ? `/demo/applications?job=${jobId}` : null}
      stage={stage}
      onMove={move}
      adapter={adapter}
      messageNote="Demo: nothing is actually delivered."
      sent={sent}
      initialTab={initialTab}
      cv={cv}
      coverLetter={coverLetter}
    />
  );
}
