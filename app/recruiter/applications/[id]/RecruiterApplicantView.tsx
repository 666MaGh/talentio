"use client";

import type { BoardApplication } from "@/app/recruiter/jobs/[jobId]/Board";
import ApplicantView, {
  type ApplicantTab,
  type SentItem,
} from "@/components/applicants/applicant-view";
import { apiMessageAdapter } from "@/components/applicants/message-composer";
import type { MessageKind } from "@/lib/message-kind";
import { STAGE_LABELS, type StageValue } from "@/lib/stages";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

/** The applicant page for the signed-in app: moves and messages go to the API. */
export default function RecruiterApplicantView({
  application,
  jobHref,
  sent,
  initialTab,
  initialDraft,
  cv,
  coverLetter,
}: {
  application: BoardApplication;
  jobHref: string | null;
  sent: SentItem[];
  initialTab: ApplicantTab;
  initialDraft?: MessageKind;
  cv: ReactNode;
  coverLetter: ReactNode;
}) {
  const router = useRouter();
  const [stage, setStage] = useState<StageValue>(application.stage);
  const [pending, setPending] = useState(false);

  const marking = useRef(false);
  const markRead = useCallback(async () => {
    if (marking.current) return;
    marking.current = true;
    try {
      const response = await fetch(
        `/api/recruiter/applications/${application.id}/messages/read`,
        { method: "POST" },
      );
      if (response.ok) router.refresh();
    } finally {
      marking.current = false;
    }
  }, [application.id, router]);

  async function move(next: StageValue) {
    if (pending || next === stage) return;
    const previous = stage;
    setStage(next);
    setPending(true);
    try {
      const response = await fetch(`/api/recruiter/applications/${application.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: next }),
      });
      if (!response.ok) throw new Error("Request failed");
      toast.success(`${application.name} moved to ${STAGE_LABELS[next]}.`);
      router.refresh();
    } catch {
      setStage(previous);
      toast.error("Could not move the application. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <ApplicantView
      application={application}
      backHref="/recruiter/all"
      backLabel="All applications"
      jobHref={jobHref}
      stage={stage}
      onMove={move}
      movePending={pending}
      adapter={apiMessageAdapter}
      onMessageSent={() => router.refresh()}
      onMessagesOpened={markRead}
      sent={sent}
      initialTab={initialTab}
      initialDraft={initialDraft}
      cv={cv}
      coverLetter={coverLetter}
    />
  );
}
