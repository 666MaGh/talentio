"use client";

import { useDemoStore } from "@/components/demo/demo-store";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import ApplicantCard from "@/components/applicants/applicant-card";
import ScoreLegend from "@/components/applicants/score-legend";
import { useViewMode, ViewToggle } from "@/components/applicants/view-mode";
import { scoreBand, scoreColors } from "@/lib/scoring";
import { STAGE_LABELS, stageBadgeVariant, type StageValue } from "@/lib/stages";
import { FileTextIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { NativeSelect } from "@/components/ui/native-select";

export type DemoApplicationRow = {
  id: string;
  name: string;
  email: string;
  stage: string;
  jobId: string | null;
  jobTitle: string | null;
  score: number | null;
  summary?: string;
  strengths?: string[];
  gaps?: string[];
  evaluated?: string;
  model?: string;
  hasCoverLetter?: boolean;
};

/** Every application, with the stage the visitor last gave it. */
export default function DemoApplicationsList({
  rows: allRows,
  initialJobId = null,
}: {
  rows: DemoApplicationRow[];
  /** The listing the page was opened for, from `?job=`. */
  initialJobId?: string | null;
}) {
  const { stageOf } = useDemoStore();
  const [mode, setMode] = useViewMode();
  const router = useRouter();
  const pathname = usePathname();

  const listings = [
    ...new Map(
      allRows
        .filter((a) => a.jobId)
        .map((a) => [a.jobId as string, a.jobTitle ?? "Unknown listing"]),
    ),
  ];
  // An id that matches no listing is ignored rather than showing an empty page.
  const [jobId, setJobId] = useState<string | null>(
    initialJobId && listings.some(([id]) => id === initialJobId)
      ? initialJobId
      : null,
  );
  const rows = jobId ? allRows.filter((a) => a.jobId === jobId) : allRows;

  function chooseListing(next: string | null) {
    setJobId(next);
    router.replace(next ? `${pathname}?job=${next}` : pathname, {
      scroll: false,
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <ViewToggle mode={mode} onChange={setMode} />
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          Listing
          <NativeSelect
            aria-label="Filter by listing"
            value={jobId ?? ""}
            onChange={(event) => chooseListing(event.target.value || null)} className="max-w-56"
          >
            <option value="">All listings</option>
            {listings.map(([id, title]) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </NativeSelect>
        </label>
        {jobId && (
          <span className="text-sm text-muted-foreground">
            {rows.length} of {allRows.length}
          </span>
        )}
        <div className="ms-auto">
          <ScoreLegend />
        </div>
      </div>
      {mode === "cards" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {rows.map((a) => (
            <ApplicantCard
              key={a.id}
              data={{
                id: a.id,
                name: a.name,
                email: a.email,
                jobTitle: a.jobTitle,
                stage: stageOf(a.id, a.stage),
                score: a.score,
                summary: a.summary,
                strengths: a.strengths,
                gaps: a.gaps,
                evaluated: a.evaluated,
                model: a.model,
                hasCoverLetter: a.hasCoverLetter,
              }}
              hrefBase="/demo/applications"
            />
          ))}
        </div>
      ) : (
        <Card className="gap-0 p-0">
          <ul className="divide-y divide-border">
            {rows.map((a) => {
              const stage = stageOf(a.id, a.stage);
              const band = a.score === null ? null : scoreBand(a.score);
              return (
                <li key={a.id} className="flex items-center gap-4 px-4 py-3">
                  <Link
                    href={`/demo/applications/${a.id}`}
                    className="flex min-w-0 flex-1 flex-col rounded-md hover:text-primary"
                  >
                    <span className="truncate text-lg font-medium">
                      {a.name}
                    </span>
                    <span className="measured truncate text-sm text-muted-foreground">
                      {a.jobTitle ?? "Unknown listing"} · {a.email}
                    </span>
                  </Link>
                  <span className="hidden gap-4 text-base sm:flex">
                    <Link
                      href={`/demo/applications/${a.id}?tab=cv`}
                      className="inline-flex items-center gap-1 text-primary hover:underline"
                    >
                      <FileTextIcon className="size-4" />
                      CV
                    </Link>
                    <Link
                      href={`/demo/applications/${a.id}?tab=cover-letter`}
                      className="inline-flex items-center gap-1 text-primary hover:underline"
                    >
                      <FileTextIcon className="size-4" />
                      Cover letter
                    </Link>
                  </span>
                  <Badge
                    variant={stageBadgeVariant(stage as StageValue)}
                    className="hidden shrink-0 sm:inline-flex"
                  >
                    {STAGE_LABELS[stage as StageValue] ?? stage}
                  </Badge>
                  <span
                    className="measured w-12 shrink-0 text-right text-3xl leading-none font-normal"
                    style={
                      a.score === null
                        ? undefined
                        : { color: scoreColors(a.score).text }
                    }
                    title={band?.label ?? "Not scored"}
                  >
                    {a.score ?? "—"}
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
