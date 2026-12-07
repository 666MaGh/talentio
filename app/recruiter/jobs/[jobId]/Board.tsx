"use client";

import AssessmentView from "@/components/assessment";
import MessageDialog, {
  apiMessageAdapter,
  type MessageAdapter,
  type MessageTarget,
} from "@/components/applicants/message-dialog";
import { parseFindings, type AssessmentData } from "@/lib/assessment";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import logger from "@/lib/logger";
import { useRouter } from "next/navigation";
import { scoreBand, scoreColors } from "@/lib/scoring";
import { cn } from "@/lib/utils";
import {
  DotsSixVerticalIcon,
  EnvelopeSimpleIcon,
  EyeIcon,
  FileDocIcon,
  FilePdfIcon,
  PhoneIcon,
  PlusCircleIcon,
  ShieldCheckIcon,
  SpinnerGapIcon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import {
  STAGES,
  STAGE_LABELS,
  STAGE_VALUES,
  type StageValue,
} from "@/lib/stages";
import { NativeSelect } from "@/components/ui/native-select";

export type BoardAnswer = { question: string; options: string[] };

export type BoardApplication = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  stage: StageValue;
  appliedAt: string;
  resumePath: string;
  coverLetterPath: string | null;
  score: number | null;
  assessment: AssessmentData | null;
  reviewRequestedWithoutAi: boolean;
  conditions: { text: string; answer: boolean }[];
  answers: BoardAnswer[];
  /** Set when one Board mixes several listings, so a card can say which. */
  jobTitle?: string | null;
};

/**
 * Optional replacements for what the Board does when a recruiter acts. The
 * signed-in app passes none and talks to the API; the demo passes its own so
 * nothing ever leaves the browser.
 */
export type BoardActions = {
  /** Called instead of the PATCH request. Throw to roll the card back. */
  move?: (id: string, stage: StageValue) => void | Promise<void>;
  /** How the Message dialog previews and sends. Defaults to the API. */
  messages?: MessageAdapter;
  /** A line under the Message dialog, such as the demo's disclaimer. */
  messageNote?: string;
  /**
   * Where an applicant's own page is. When given, a card's name, CV and cover
   * letter open it in the same tab instead of an uploaded file in a new one.
   */
  detailHref?: (id: string, tab?: "cv" | "cover-letter") => string;
};

type Props = {
  jobId: string;
  applications: BoardApplication[];
  actions?: BoardActions;
  /**
   * Path of the applicant pages, such as "/recruiter/applications". A server
   * page cannot pass a function, so this is the plain-data way to turn on
   * `actions.detailHref`.
   */
  detailBase?: string;
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function parseList(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function ScoreBadge({
  score,
  reviewRequestedWithoutAi,
}: {
  score: number | null;
  reviewRequestedWithoutAi: boolean;
}) {
  if (reviewRequestedWithoutAi) {
    return (
      <span
        className="shrink-0 rounded-md border border-primary/30 bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary"
        title="The Applicant asked for a review without AI"
      >
        No AI
      </span>
    );
  }
  if (score === null) {
    return (
      <span
        className="shrink-0 rounded-md border border-dashed px-2 py-0.5 text-xs text-muted-foreground"
        title="This application has not been scored yet"
      >
        Not scored
      </span>
    );
  }
  const band = scoreBand(score);
  const colors = scoreColors(score);
  return (
    <span
      className="shrink-0 rounded-md border px-2 py-0.5 text-xs font-semibold tabular-nums"
      style={{
        color: colors.text,
        backgroundColor: colors.tint,
        borderColor: `color-mix(in oklab, ${colors.accent} 45%, transparent)`,
      }}
      title={`AI score · ${band.label}`}
    >
      {score}
    </span>
  );
}

/** A link to an applicant's CV or cover letter: their own page, or the file. */
function DocLink({
  application,
  kind,
  href,
  label,
  detailHref,
}: {
  application: BoardApplication;
  kind: "cv" | "cover-letter";
  href: string;
  label: string;
  detailHref?: BoardActions["detailHref"];
}) {
  const className =
    "inline-flex items-center gap-1 font-medium text-primary underline-offset-3 hover:underline";
  const icon = href.endsWith(".docx") ? (
    <FileDocIcon className="size-3.5" />
  ) : (
    <FilePdfIcon className="size-3.5" />
  );
  if (detailHref) {
    return (
      <Link href={detailHref(application.id, kind)} className={className}>
        {icon}
        {label}
      </Link>
    );
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      {icon}
      {label}
    </a>
  );
}

function ApplicationCard({
  application,
  pending,
  scoring,
  dragging,
  onDragStart,
  onDragEnd,
  onMove,
  onScore,
  onMessage,
  detailHref,
}: {
  application: BoardApplication;
  pending: boolean;
  scoring: boolean;
  dragging: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onMove: (stage: StageValue) => void;
  onScore: () => void;
  onMessage: () => void;
  detailHref?: BoardActions["detailHref"];
}) {
  const [assessmentOpen, setAssessmentOpen] = useState(false);

  return (
    <>
      <Card
        size="sm"
        nested
        className={cn(
          "transition-opacity",
          pending && "opacity-60",
          dragging && "opacity-40",
        )}
      >
        <CardContent className="flex flex-col gap-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              {detailHref ? (
                <Link
                  href={detailHref(application.id)}
                  className="block truncate text-sm font-medium hover:text-primary hover:underline"
                >
                  {application.name}
                </Link>
              ) : (
                <p className="truncate text-sm font-medium">
                  {application.name}
                </p>
              )}
              <p className="truncate text-xs text-muted-foreground">
                {application.jobTitle ?? application.email}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <ScoreBadge
                score={application.score}
                reviewRequestedWithoutAi={application.reviewRequestedWithoutAi}
              />
              {application.reviewRequestedWithoutAi && (
                <ShieldCheckIcon
                  className="size-4 text-primary"
                  aria-label="Review requested without AI"
                />
              )}
              <button
                type="button"
                draggable
                onDragStart={(event) => {
                  event.dataTransfer.setData("text/plain", application.id);
                  event.dataTransfer.effectAllowed = "move";
                  onDragStart();
                }}
                onDragEnd={onDragEnd}
                aria-label={`Drag ${application.name}`}
                className="cursor-grab rounded p-1 text-muted-foreground hover:bg-muted active:cursor-grabbing"
              >
                <DotsSixVerticalIcon className="size-4" />
              </button>
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            Applied {formatDate(application.appliedAt)}
          </p>

          {application.phone && (
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <PhoneIcon className="size-3" />
              {application.phone}
            </p>
          )}

          <div className="flex flex-wrap gap-2 text-xs">
            <DocLink
              application={application}
              kind="cv"
              href={application.resumePath}
              label="CV"
              detailHref={detailHref}
            />
            {application.coverLetterPath && (
              <DocLink
                application={application}
                kind="cover-letter"
                href={application.coverLetterPath}
                label="Cover letter"
                detailHref={detailHref}
              />
            )}
          </div>

          {application.answers.length > 0 && (
            <details className="rounded-md border bg-muted/30 px-2 py-1.5">
              <summary className="cursor-pointer text-xs text-muted-foreground">
                Screening answers
              </summary>
              <div className="mt-1.5 flex flex-col gap-2">
                {application.answers.map((answer) => (
                  <div key={answer.question} className="flex flex-col gap-0.5">
                    <p className="text-xs text-foreground">{answer.question}</p>
                    <div className="flex flex-wrap gap-1">
                      {answer.options.map((option) => (
                        <span
                          key={option}
                          className="rounded border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary"
                        >
                          {option}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </details>
          )}

          {application.conditions.length > 0 && (
            <details className="rounded-md border bg-muted/30 px-2 py-1.5">
              <summary className="cursor-pointer text-xs text-muted-foreground">
                Conditions
              </summary>
              <ul className="mt-1.5 flex flex-col gap-1">
                {application.conditions.map((condition, index) => (
                  <li
                    key={index}
                    className="flex items-start justify-between gap-2 text-xs"
                  >
                    <span className="text-foreground">{condition.text}</span>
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
            </details>
          )}

          {application.reviewRequestedWithoutAi && (
            <p className="flex items-start gap-1.5 rounded-md border border-primary/30 bg-primary/5 px-2 py-1.5 text-xs leading-snug text-primary">
              <ShieldCheckIcon className="mt-0.5 size-3.5 shrink-0" />
              Review requested without AI. The score is hidden.
            </p>
          )}

          <div className="flex flex-col gap-2 border-t pt-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {application.assessment && (
                  <Button
                    type="button"
                    variant="ghost"
                   
                    onClick={() => setAssessmentOpen(true)}
                  >
                    <EyeIcon className="size-3.5" />
                    Assessment
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                 
                  onClick={onMessage}
                >
                  <EnvelopeSimpleIcon className="size-3.5" />
                  Message
                </Button>
                {!application.assessment &&
                  !application.reviewRequestedWithoutAi && (
                    <Button
                      type="button"
                      variant="ghost"
                     
                      onClick={onScore}
                      disabled={scoring}
                    >
                      {scoring ? (
                        <SpinnerGapIcon className="size-3.5 animate-spin" />
                      ) : (
                        <PlusCircleIcon className="size-3.5" />
                      )}
                      {scoring ? "Scoring…" : "Score now"}
                    </Button>
                  )}
              </div>
              <label
                htmlFor={`stage-${application.id}`}
                className="text-xs uppercase tracking-wide text-muted-foreground"
              >
                Move to
              </label>
            </div>
            <NativeSelect
              id={`stage-${application.id}`}
              value={application.stage}
              disabled={pending}
              onChange={(event) => onMove(event.target.value as StageValue)} className="w-full"
            >
              {STAGE_VALUES.map((stage) => (
                <option key={stage} value={stage}>
                  {STAGE_LABELS[stage]}
                </option>
              ))}
            </NativeSelect>
          </div>
        </CardContent>
      </Card>
      <Dialog open={assessmentOpen} onOpenChange={setAssessmentOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base">
              Assessment: {application.name}
            </DialogTitle>
          </DialogHeader>
          <AssessmentView
            assessment={application.assessment}
            reviewRequestedWithoutAi={application.reviewRequestedWithoutAi}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function Board({
  jobId,
  applications,
  actions,
  detailBase,
}: Props) {
  const router = useRouter();
  const detailHref: BoardActions["detailHref"] =
    actions?.detailHref ??
    (detailBase
      ? (id, tab) => `${detailBase}/${id}${tab ? `?tab=${tab}` : ""}`
      : undefined);
  const [items, setItems] = useState(applications);
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());
  const [scoringIds, setScoringIds] = useState<Set<string>>(new Set());
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<StageValue | null>(null);
  const [messageTarget, setMessageTarget] = useState<MessageTarget | null>(
    null,
  );

  async function scoreNow(id: string) {
    if (scoringIds.has(id)) return;
    setScoringIds((prev) => new Set(prev).add(id));
    try {
      const response = await fetch(`/api/recruiter/applications/${id}/score`, {
        method: "POST",
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error ?? "Request failed");
      }
      const data = (await response.json()) as {
        score: number;
        reasoning: string;
        findings: string;
        strengths: string;
        gaps: string;
        riskFactors: string;
        provider: string;
        model: string;
        evaluatorVersion: string;
      };
      setItems((prev) =>
        prev.map((application) =>
          application.id === id
            ? {
                ...application,
                score: data.score,
                assessment: {
                  score: data.score,
                  reasoning: data.reasoning,
                  findings: parseFindings(data.findings),
                  strengths: parseList(data.strengths),
                  gaps: parseList(data.gaps),
                  riskFactors: parseList(data.riskFactors),
                  provider: data.provider,
                  model: data.model,
                  evaluatorVersion: data.evaluatorVersion,
                },
              }
            : application,
        ),
      );
      toast.success("Application scored.");
    } catch (err) {
      logger.error({ id, err }, "Board: failed to score application");
      toast.error(
        err instanceof Error ? err.message : "Could not score the application.",
      );
    } finally {
      setScoringIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  }

  async function move(id: string, stage: StageValue) {
    if (pendingIds.has(id)) return;
    const current = items.find((application) => application.id === id);
    if (!current || current.stage === stage) return;

    const previousStage = current.stage;
    setItems((prev) =>
      prev.map((application) =>
        application.id === id ? { ...application, stage } : application,
      ),
    );
    setPendingIds((prev) => new Set(prev).add(id));

    try {
      if (actions?.move) {
        await actions.move(id, stage);
      } else {
        const response = await fetch(`/api/recruiter/applications/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ stage }),
        });
        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.error ?? "Request failed");
        }
        // The to-do count in the sidebar depends on where cards stand.
        router.refresh();
      }
      toast.success(`${current.name} moved to ${STAGE_LABELS[stage]}.`);
    } catch (err) {
      setItems((prev) =>
        prev.map((application) =>
          application.id === id
            ? { ...application, stage: previousStage }
            : application,
        ),
      );
      logger.error({ id, stage, err }, "Board: failed to move application");
      toast.error("Could not move the application. Please try again.");
    } finally {
      setPendingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  }

  function column(stage: StageValue, apps: BoardApplication[]) {
    const isRejected = stage === "REJECTED";
    return (
      <section
        key={stage}
        aria-labelledby={`column-${jobId}-${stage}`}
        onDragOver={(event) => {
          event.preventDefault();
          event.dataTransfer.dropEffect = "move";
          if (dragOverStage !== stage) setDragOverStage(stage);
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node)) {
            setDragOverStage((current) => (current === stage ? null : current));
          }
        }}
        onDrop={(event) => {
          event.preventDefault();
          setDragOverStage(null);
          const id = event.dataTransfer.getData("text/plain");
          setDraggingId(null);
          if (id) void move(id, stage);
        }}
        className={cn(
          "flex max-h-[calc(100svh-11rem)] w-72 shrink-0 snap-start flex-col box overflow-hidden border bg-muted/20 transition-colors [--padding:0.5rem]",
          isRejected && "border-destructive/30 bg-destructive/5",
          dragOverStage === stage && "border-primary bg-primary/5",
        )}
      >
        <header className="flex shrink-0 items-center justify-between gap-2 border-b bg-card/95 px-4 py-2.5 backdrop-blur">
          <h2
            id={`column-${jobId}-${stage}`}
            className="truncate text-sm font-medium"
          >
            {STAGE_LABELS[stage]}
          </h2>
          <Badge
            variant={apps.length > 0 ? "secondary" : "outline"}
            className="text-xs tabular-nums"
            aria-label={`${apps.length} applications in ${STAGE_LABELS[stage]}`}
          >
            {apps.length}
          </Badge>
        </header>
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-2">
          {apps.length === 0 ? (
            <div className="box-in border border-dashed px-3 py-8 text-center">
              <p className="text-xs font-medium text-muted-foreground">
                No applications
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Drag a card here, or use “Move to” on a card.
              </p>
            </div>
          ) : (
            apps.map((application) => (
              <ApplicationCard
                key={application.id}
                application={application}
                pending={pendingIds.has(application.id)}
                scoring={scoringIds.has(application.id)}
                dragging={draggingId === application.id}
                onDragStart={() => setDraggingId(application.id)}
                onDragEnd={() => {
                  setDraggingId(null);
                  setDragOverStage(null);
                }}
                onMove={(nextStage) => void move(application.id, nextStage)}
                onScore={() => void scoreNow(application.id)}
                detailHref={detailHref}
                onMessage={() =>
                  setMessageTarget({
                    id: application.id,
                    name: application.name,
                    email: application.email,
                  })
                }
              />
            ))
          )}
        </div>
      </section>
    );
  }

  const columns: StageValue[] = [...STAGES, "REJECTED"];

  return (
    <>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="text-xs text-muted-foreground">
          Drag an application between columns, or use “Move to” on a card.
        </p>
        <p className="tabular-nums text-xs text-muted-foreground">
          {items.length} applications · {columns.length} stages
        </p>
      </div>
      <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-4">
        {columns.map((stage) =>
          column(
            stage,
            items.filter((application) => application.stage === stage),
          ),
        )}
      </div>
      <MessageDialog
        target={messageTarget}
        adapter={actions?.messages ?? apiMessageAdapter}
        note={actions?.messageNote}
        onOpenChange={(open) => {
          if (!open) {
            setMessageTarget(null);
            // A sent mail can clear a to-do; the demo keeps its own state.
            if (!actions?.messages) router.refresh();
          }
        }}
      />
    </>
  );
}
