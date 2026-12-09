"use client";

import AssessmentView from "@/components/assessment";
import { parseFindings, type AssessmentData } from "@/lib/assessment";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import ApplicantCard, {
  type ApplicantCardData,
} from "@/components/applicants/applicant-card";
import ScoreLegend from "@/components/applicants/score-legend";
import { useViewMode, ViewToggle } from "@/components/applicants/view-mode";
import { scoreBand, scoreColors } from "@/lib/scoring";
import {
  EyeIcon,
  FileTextIcon,
  PlusCircleIcon,
  ShieldCheckIcon,
  SpinnerGapIcon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import {
  STAGE_LABELS,
  STAGE_VALUES,
  stageToneClass,
  type StageValue,
} from "@/lib/stages";
import { NativeSelect } from "@/components/ui/native-select";

type Evaluation = {
  score: number;
  reasoning: string;
  findings: string;
  strengths: string;
  gaps: string;
  riskFactors: string;
  provider: string;
  model: string;
  evaluatorVersion: string;
  createdAt: Date;
} | null;

type Application = {
  id: string;
  name: string;
  email: string;
  stage: string;
  appliedAt: Date;
  job: { id: string; title: string } | null;
  evaluation: Evaluation;
  reviewRequestedWithoutAi: boolean;
  resumePath: string;
  coverLetterPath: string | null;
};

function parseList(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function toAssessment(evaluation: Evaluation): AssessmentData | null {
  if (!evaluation) return null;
  return {
    score: evaluation.score,
    reasoning: evaluation.reasoning,
    findings: parseFindings(evaluation.findings),
    strengths: parseList(evaluation.strengths),
    gaps: parseList(evaluation.gaps),
    riskFactors: parseList(evaluation.riskFactors),
    provider: evaluation.provider,
    model: evaluation.model,
    evaluatorVersion: evaluation.evaluatorVersion,
  };
}

/**
 * Moves one Application to a Stage. The select is the accessible path; the
 * Board adds drag and drop on top of the same API.
 */
function StageSelect({ application }: { application: Application }) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);

  async function change(next: string) {
    if (!next || next === application.stage) return;
    setIsPending(true);
    try {
      const response = await fetch(
        `/api/recruiter/applications/${application.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ stage: next }),
        },
      );
      if (!response.ok) {
        throw new Error("Request failed");
      }
      toast.success(`Moved to ${STAGE_LABELS[next as StageValue]}.`);
      router.refresh();
    } catch {
      toast.error("Could not move the application. Please try again.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <NativeSelect
      value=""
      disabled={isPending}
      onChange={(event) => change(event.target.value)}
      aria-label={`Change status for ${application.name}`}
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
  );
}

type SortKey = "name" | "job" | "score" | "applied";

function SortHead({
  label,
  sortKey,
  sort,
  onSort,
  align = "left",
}: {
  label: string;
  sortKey: SortKey;
  sort: { key: SortKey; dir: 1 | -1 };
  onSort: (key: SortKey) => void;
  align?: "left" | "right";
}) {
  const active = sort.key === sortKey;
  return (
    <TableHead
      className={align === "right" ? "text-right" : undefined}
      scope="col"
      aria-sort={
        active ? (sort.dir === 1 ? "ascending" : "descending") : undefined
      }
    >
      <Button
        type="button"
        variant="ghost"
        aria-description="Sortable"
        onClick={() => onSort(sortKey)}
        className="-mx-2 text-xs uppercase tracking-wide text-muted-foreground"
      >
        {label}
        <span aria-hidden className={active ? "text-foreground" : "opacity-40"}>
          {active && sort.dir === 1 ? "↑" : "↓"}
        </span>
      </Button>
    </TableHead>
  );
}

type Sort = { key: SortKey; dir: 1 | -1 };

const SORT_OPTIONS: { value: string; label: string; sort: Sort }[] = [
  { value: "applied-desc", label: "Newest first", sort: { key: "applied", dir: -1 } },
  { value: "score-desc", label: "Best match first", sort: { key: "score", dir: -1 } },
  { value: "name-asc", label: "Name A–Z", sort: { key: "name", dir: 1 } },
];

function sameSort(a: Sort, b: Sort): boolean {
  return a.key === b.key && a.dir === b.dir;
}

function sortApplications(
  applications: Application[],
  sort: Sort,
): Application[] {
  return [...applications].sort((a, b) => {
    const dir = sort.dir;
    switch (sort.key) {
      case "name":
        return a.name.localeCompare(b.name) * dir;
      case "job":
        return (a.job?.title ?? "").localeCompare(b.job?.title ?? "") * dir;
      case "score": {
        // A score that does not exist sorts below every real score.
        const value = (app: Application) =>
          app.evaluation?.score ?? (app.reviewRequestedWithoutAi ? -1 : -2);
        return (value(a) - value(b)) * dir;
      }
      case "applied":
      default:
        return (
          (new Date(a.appliedAt).getTime() - new Date(b.appliedAt).getTime()) *
          dir
        );
    }
  });
}

function cardData(application: Application): ApplicantCardData {
  const evaluation = application.evaluation;
  return {
    id: application.id,
    name: application.name,
    email: application.email,
    jobTitle: application.job?.title ?? null,
    stage: application.stage,
    score: evaluation?.score ?? null,
    noAi: application.reviewRequestedWithoutAi,
    summary: evaluation?.reasoning,
    strengths: evaluation ? parseList(evaluation.strengths) : [],
    gaps: evaluation ? parseList(evaluation.gaps) : [],
    evaluated: evaluation
      ? `${evaluation.evaluatorVersion || "evaluator"} · ${new Date(evaluation.createdAt).toISOString().slice(0, 10)}`
      : undefined,
    model: evaluation?.model,
    hasCoverLetter: application.coverLetterPath !== null,
  };
}

/** Cards or list, with the same sort for both. */
export default function ApplicationsTable({
  applications,
}: {
  applications: Application[];
}) {
  const [mode, setMode] = useViewMode();
  const [sort, setSort] = useState<Sort>({ key: "applied", dir: -1 });

  function toggle(key: SortKey) {
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 1 ? -1 : 1 }
        : { key, dir: key === "name" || key === "job" ? 1 : -1 },
    );
  }

  const rows = sortApplications(applications, sort);
  const sortValue =
    SORT_OPTIONS.find((option) => sameSort(option.sort, sort))?.value ?? "custom";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <ViewToggle mode={mode} onChange={setMode} />
        <div className="flex items-center gap-2">
          <Label htmlFor="applications-sort" className="text-sm text-muted-foreground">
            Sort
          </Label>
          <NativeSelect
            id="applications-sort"
            value={sortValue}
            onChange={(event) => {
              const next = SORT_OPTIONS.find(
                (option) => option.value === event.target.value,
              );
              if (next) setSort(next.sort);
            }}
          >
            {sortValue === "custom" && (
              <option value="custom" disabled>
                Custom order
              </option>
            )}
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="ms-auto">
          <ScoreLegend />
        </div>
      </div>

      {mode === "cards" ? (
        rows.length === 0 ? (
          <EmptyApplications />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {rows.map((application) => (
              <ApplicantCard
                key={application.id}
                data={cardData(application)}
                hrefBase="/recruiter/applications"
                actions={
                  <>
                    <StageSelect application={application} />
                    <AssessmentButton
                      application={application}
                      assessment={toAssessment(application.evaluation)}
                    />
                  </>
                }
              />
            ))}
          </div>
        )
      ) : (
        <ApplicationsList
          rows={rows}
          total={applications.length}
          sort={sort}
          onSort={toggle}
        />
      )}
    </div>
  );
}

function EmptyApplications() {
  return (
    <div className="box border border-border bg-card px-4 py-10 text-center">
      <p className="text-sm font-medium">No applications yet</p>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
        Applications arrive when someone applies through a listing’s public
        page. Check that a listing is published and share its link.
      </p>
    </div>
  );
}

function ApplicationsList({
  rows,
  total,
  sort,
  onSort: toggle,
}: {
  rows: Application[];
  total: number;
  sort: Sort;
  onSort: (key: SortKey) => void;
}) {
  return (
    <div className="box min-w-0 overflow-hidden border border-border bg-card">
      <Table
        aria-label="Applications"
        className="min-w-[48rem] [&_td:first-child]:ps-5 [&_td:last-child]:pe-5 [&_th:first-child]:ps-5 [&_th:last-child]:pe-5"
        scrollLabel="Scroll applications table"
      >
        <TableHeader>
          <TableRow>
            <SortHead label="Name" sortKey="name" sort={sort} onSort={toggle} />
            <SortHead
              label="Position"
              sortKey="job"
              sort={sort}
              onSort={toggle}
            />
            <TableHead className="text-xs uppercase tracking-wide">Email</TableHead>
            <TableHead className="text-xs uppercase tracking-wide">Stage</TableHead>
            <SortHead
              label="AI score"
              sortKey="score"
              sort={sort}
              onSort={toggle}
              align="right"
            />
            <SortHead
              label="Applied"
              sortKey="applied"
              sort={sort}
              onSort={toggle}
            />
            <TableHead className="text-right text-xs uppercase tracking-wide">Assessment</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="[&_td]:align-middle">
          {rows.map((application) => {
            const assessment = toAssessment(application.evaluation);
            const band = assessment ? scoreBand(assessment.score) : null;
            return (
              <TableRow key={application.id} className="hover:bg-muted/40">
                <TableCell className="text-sm font-semibold">
                  <div className="flex flex-col gap-1">
                    <Link
                      href={`/recruiter/applications/${application.id}`}
                      className="hover:text-primary hover:underline"
                    >
                      {application.name}
                    </Link>
                    <span className="flex gap-4 text-xs font-normal">
                      <Link
                        href={`/recruiter/applications/${application.id}?tab=cv`}
                        className="inline-flex items-center gap-1 text-muted-foreground underline-offset-3 hover:text-primary hover:underline"
                      >
                        <FileTextIcon className="size-3.5" />
                        CV
                      </Link>
                      {application.coverLetterPath && (
                        <Link
                          href={`/recruiter/applications/${application.id}?tab=cover-letter`}
                          className="inline-flex items-center gap-1 text-muted-foreground underline-offset-3 hover:text-primary hover:underline"
                        >
                          <FileTextIcon className="size-3.5" />
                          Cover letter
                        </Link>
                      )}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="measured text-sm text-muted-foreground">
                  {application.job ? (
                    <Link href={`/recruiter/jobs/${application.job.id}/overview`} className="hover:text-primary hover:underline">
                      {application.job.title}
                    </Link>
                  ) : (
                    <span>Unassigned</span>
                  )}
                </TableCell>
                <TableCell className="measured max-w-64 break-words text-sm text-cool">
                  {application.email}
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className={stageToneClass(application.stage)}>
                      {STAGE_LABELS[application.stage as StageValue] ?? application.stage}
                    </Badge>
                    <StageSelect application={application} />
                  </div>
                </TableCell>
                <TableCell className="measured text-right">
                  {application.reviewRequestedWithoutAi ? (
                    <span className="inline-flex items-center gap-1 text-sm font-medium text-primary">
                      <ShieldCheckIcon className="size-3.5" />
                      No AI
                    </span>
                  ) : assessment ? (
                    <span
                      className="measured inline-flex min-w-11 items-center justify-center rounded-md px-2 py-1 text-lg leading-none font-semibold"
                      style={{
                        color: scoreColors(assessment.score).text,
                        backgroundColor: scoreColors(assessment.score).tint,
                      }}
                      title={band?.label}
                    >
                      {assessment.score}
                    </span>
                  ) : (
                    <span className="text-sm font-normal text-muted-foreground">
                      Not scored
                    </span>
                  )}
                </TableCell>
                <TableCell className="measured text-sm text-muted-foreground">
                  {new Date(application.appliedAt).toLocaleDateString()}
                </TableCell>
                <TableCell className="text-right">
                  <AssessmentButton
                    application={application}
                    assessment={assessment}
                  />
                </TableCell>
              </TableRow>
            );
          })}
          {total === 0 && (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={7} className="py-10 text-center">
                <p className="text-sm font-medium">No applications yet</p>
                <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
                  Applications arrive when someone applies through a listing’s
                  public page. Check that a listing is published and share its
                  link.
                </p>
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}

function AssessmentButton({
  application,
  assessment,
}: {
  application: Application;
  assessment: AssessmentData | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [scoring, setScoring] = useState(false);

  async function scoreNow() {
    setScoring(true);
    try {
      const response = await fetch(
        `/api/recruiter/applications/${application.id}/score`,
        { method: "POST" },
      );
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error ?? "Request failed");
      }
      toast.success("Application scored.");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not score the application.",
      );
    } finally {
      setScoring(false);
    }
  }

  if (application.reviewRequestedWithoutAi) {
    return <span className="text-sm text-muted-foreground">Hidden</span>;
  }

  if (!assessment) {
    return (
      <Button
        variant="outline"
        onClick={scoreNow}
        disabled={scoring}
      >
        {scoring ? (
          <SpinnerGapIcon className="size-3.5 animate-spin" />
        ) : (
          <PlusCircleIcon className="size-3.5" />
        )}
        {scoring ? "Scoring…" : "Score now"}
      </Button>
    );
  }

  return (
    <>
      <Button
        variant="outline"
        onClick={() => setOpen(true)}
      >
        <EyeIcon className="size-3.5" />
        View
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base">
              Assessment: {application.name}
            </DialogTitle>
          </DialogHeader>
          <AssessmentView
            assessment={assessment}
            reviewRequestedWithoutAi={application.reviewRequestedWithoutAi}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
