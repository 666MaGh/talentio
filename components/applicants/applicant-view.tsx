"use client";

import type { BoardApplication } from "@/app/recruiter/jobs/[jobId]/Board";
import AssessmentView from "@/components/assessment";
import Conversation, { type SentItem } from "@/components/applicants/conversation";
import type { MessageAdapter } from "@/components/applicants/message-composer";
import type { MessageKind } from "@/lib/message-kind";
import PageHeader from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { scoreBand, scoreColors } from "@/lib/scoring";
import {
  STAGE_LABELS,
  STAGE_VALUES,
  stageBadgeVariant,
  type StageValue,
} from "@/lib/stages";
import { cn } from "@/lib/utils";
import { BriefcaseIcon, CaretLeftIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { NativeSelect } from "@/components/ui/native-select";

export type { SentItem };

export type ApplicantTab = "summary" | "cv" | "cover-letter" | "messages";

const TABS: { id: ApplicantTab; label: string }[] = [
  { id: "summary", label: "Summary" },
  { id: "cv", label: "CV" },
  { id: "cover-letter", label: "Cover letter" },
  { id: "messages", label: "Messages" },
];

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * One applicant, the way a recruiter sees them: the assessment first, then the
 * CV and cover letter on the same page, then the messages. The signed-in app
 * and the demo both use it; each supplies where the data goes.
 */
export default function ApplicantView({
  application,
  backHref,
  backLabel,
  jobHref,
  stage,
  onMove,
  movePending = false,
  adapter,
  messageNote,
  onMessageSent,
  onMessagesOpened,
  sent,
  initialTab,
  initialDraft,
  cv,
  coverLetter,
}: {
  application: BoardApplication;
  backHref: string;
  backLabel: string;
  /** The listing's own page, when there is one to link to. */
  jobHref: string | null;
  stage: StageValue;
  onMove: (stage: StageValue) => void;
  movePending?: boolean;
  adapter: MessageAdapter;
  messageNote?: string;
  onMessageSent?: () => void;
  /** The messages tab is open and holds replies nobody has read: mark them read. */
  onMessagesOpened?: () => void;
  /** Every mail with the applicant, in any order. */
  sent: SentItem[];
  initialTab: ApplicantTab;
  /** A draft to have open already, when the link that led here asked for it. */
  initialDraft?: MessageKind;
  /** Rendered on the server, shown when its tab is open. */
  cv: ReactNode;
  coverLetter: ReactNode;
}) {
  const [tab, setTab] = useState<ApplicantTab>(initialTab);
  const band = application.score === null ? null : scoreBand(application.score);
  const unread = sent.filter((m) => m.unread).length;

  useEffect(() => {
    if (tab === "messages" && unread > 0) onMessagesOpened?.();
  }, [tab, unread, onMessagesOpened]);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
      <Button
        asChild
        variant="ghost"
        className="-ml-2 w-fit text-muted-foreground hover:text-foreground"
      >
        <Link href={backHref}>
          <CaretLeftIcon data-icon="inline-start" />
          {backLabel}
        </Link>
      </Button>

      {application.jobTitle && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 box border border-border bg-card px-4 py-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
            <BriefcaseIcon className="size-5" weight="fill" />
          </span>
          <div className="flex min-w-0 flex-col">
            <span className="text-xs text-muted-foreground">Applied for</span>
            {jobHref ? (
              <Link
                href={jobHref}
                className="truncate text-base font-semibold hover:text-primary hover:underline"
              >
                {application.jobTitle}
              </Link>
            ) : (
              <span className="truncate text-base font-semibold">
                {application.jobTitle}
              </span>
            )}
          </div>
        </div>
      )}

      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2">
            {application.name}
            <Badge variant={stageBadgeVariant(stage)} className="text-xs">
              {STAGE_LABELS[stage]}
            </Badge>
          </span>
        }
        description={
          <>
            {application.email}
            {application.phone && <> · {application.phone}</>}
            {" · Applied "}
            {formatDate(application.appliedAt)}
          </>
        }
        actions={
          <>
            {band && (
              <span
                className="text-2xl font-bold tabular-nums"
                style={{ color: scoreColors(application.score ?? 0).text }}
                title={`AI score · ${band.label}`}
              >
                {application.score}
              </span>
            )}
            <label htmlFor="applicant-stage" className="sr-only">
              Change status
            </label>
            <NativeSelect
              id="applicant-stage"
              value=""
              disabled={movePending}
              onChange={(event) => {
                const next = event.target.value as StageValue;
                if (next && next !== stage) onMove(next);
              }}
            >
              <option value="" disabled>
                Change status
              </option>
              {STAGE_VALUES.map((value) => (
                <option key={value} value={value}>
                  {STAGE_LABELS[value]}
                </option>
              ))}
            </NativeSelect>
          </>
        }
      />

      <div
        role="tablist"
        aria-label="Applicant"
        className="flex flex-wrap gap-1 border-b"
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            id={`tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            onClick={() => setTab(t.id)}
            className={cn(
              "-mb-px border-b-2 px-3 py-2 text-base font-medium transition-colors",
              tab === t.id
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
            {t.id === "messages" && sent.length > 0 && (
              <span
                className={cn(
                  "ml-1.5 rounded-full px-1.5 text-xs tabular-nums",
                  unread > 0
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted",
                )}
              >
                {unread > 0 ? `${unread} new` : sent.length}
              </span>
            )}
          </button>
        ))}
      </div>

      <section
        id="panel-summary"
        role="tabpanel"
        aria-labelledby="tab-summary"
        hidden={tab !== "summary"}
        className="flex flex-col gap-4"
      >
        <Card>
          <AssessmentView
            assessment={application.assessment}
            reviewRequestedWithoutAi={application.reviewRequestedWithoutAi}
          />
        </Card>
        {application.answers.length > 0 && (
          <Card className="gap-3">
            <h2 className="text-base font-semibold">Screening answers</h2>
            {application.answers.map((answer) => (
              <div key={answer.question} className="flex flex-col gap-1">
                <p className="text-sm">{answer.question}</p>
                <div className="flex flex-wrap gap-1">
                  {answer.options.map((option) => (
                    <span
                      key={option}
                      className="rounded border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-sm font-medium text-primary"
                    >
                      {option}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </Card>
        )}
        {application.conditions.length > 0 && (
          <Card className="gap-3">
            <h2 className="text-base font-semibold">Conditions</h2>
            <ul className="flex flex-col gap-1.5">
              {application.conditions.map((condition) => (
                <li
                  key={condition.text}
                  className="flex items-start justify-between gap-3 text-sm"
                >
                  <span>{condition.text}</span>
                  <span
                    className={cn(
                      "shrink-0 font-medium",
                      condition.answer ? "text-ok" : "text-bad",
                    )}
                  >
                    {condition.answer ? "Yes" : "No"}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </section>

      <section
        id="panel-cv"
        role="tabpanel"
        aria-labelledby="tab-cv"
        hidden={tab !== "cv"}
      >
        {cv}
      </section>

      <section
        id="panel-cover-letter"
        role="tabpanel"
        aria-labelledby="tab-cover-letter"
        hidden={tab !== "cover-letter"}
      >
        {coverLetter}
      </section>

      <section
        id="panel-messages"
        role="tabpanel"
        aria-labelledby="tab-messages"
        hidden={tab !== "messages"}
        className="flex flex-col gap-4"
      >
        <Conversation
          target={{
            id: application.id,
            name: application.name,
            email: application.email,
          }}
          items={sent}
          adapter={adapter}
          initialDraft={initialDraft}
          note={messageNote}
          onSent={onMessageSent}
        />
      </section>
    </main>
  );
}
