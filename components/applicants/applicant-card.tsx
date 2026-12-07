import { Badge } from "@/components/ui/badge";
import { scoreBand, scoreColors } from "@/lib/scoring";
import { STAGE_LABELS, stageBadgeVariant, type StageValue } from "@/lib/stages";
import { FileTextIcon } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import type { ReactNode } from "react";

/** What an applicant card shows. Both the signed-in app and the demo fill it in. */
export type ApplicantCardData = {
  id: string;
  name: string;
  email: string;
  jobTitle: string | null;
  stage: string;
  /** Null when the application has not been scored. */
  score: number | null;
  /** The applicant asked for a review without AI: no score is shown. */
  noAi?: boolean;
  summary?: string;
  strengths?: string[];
  gaps?: string[];
  /** Provenance line, such as "evaluator v2 · 2026-11-21 09:14". */
  evaluated?: string;
  model?: string;
  hasCoverLetter?: boolean;
};

/**
 * One applicant as the landing page shows them: who it is, the score at
 * display size, why, and which evaluator wrote it. The colour of the score
 * runs from dark red (insufficient match) to green (perfect match).
 */
export default function ApplicantCard({
  data,
  hrefBase,
  actions,
}: {
  data: ApplicantCardData;
  /** Where the applicant page lives, such as /recruiter/applications. */
  hrefBase: string;
  /** Controls under the card, such as the stage select. */
  actions?: ReactNode;
}) {
  const scored = data.score !== null && !data.noAi;
  const colors = scored ? scoreColors(data.score as number) : null;
  const band = scored ? scoreBand(data.score as number) : null;
  const stage = data.stage as StageValue;
  const detail = `${hrefBase}/${data.id}`;

  return (
    <article
      className="flex min-w-0 flex-col box overflow-hidden border border-border/50 bg-card"
      style={{ borderLeft: `4px solid ${colors?.accent ?? "var(--border)"}` }}
      data-score={scored ? data.score : undefined}
    >
      <div className="flex items-start justify-between gap-3 px-5 py-4">
        <div className="min-w-0">
          <Link
            href={detail}
            className="block truncate text-lg font-semibold tracking-tight hover:text-primary hover:underline"
          >
            {data.name}
          </Link>
          <p className="measured mt-1 truncate text-sm text-muted-foreground">
            {data.jobTitle ?? "General Position"}
          </p>
        </div>
        <Badge variant={stageBadgeVariant(stage)} className="shrink-0">
          {STAGE_LABELS[stage] ?? data.stage}
        </Badge>
      </div>

      <div
        className="px-5 py-4"
        style={colors ? { backgroundColor: colors.tint } : undefined}
      >
        {scored ? (
          <div className="flex items-end gap-3">
            <span
              className="measured text-5xl leading-none font-normal tracking-tight"
              style={{ color: colors?.text }}
            >
              {data.score}
            </span>
            <span className="measured pb-1 text-sm text-muted-foreground">
              of 100, {band?.label.toLowerCase()}
            </span>
          </div>
        ) : (
          <p className="measured text-base text-muted-foreground">
            {data.noAi ? "Review without AI requested" : "Not scored yet"}
          </p>
        )}
      </div>

      {data.summary ? (
        <div className="bg-muted/60 px-5 py-3">
          <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
            {data.summary}
          </p>
        </div>
      ) : null}

      {data.strengths?.length || data.gaps?.length ? (
        <div className="grid grid-cols-2 gap-px bg-border/50">
          <div className="bg-card px-5 py-3">
            <p className="measured text-xs font-medium uppercase tracking-wide text-muted-foreground">strengths</p>
            <ul className="mt-1.5 flex flex-col gap-1">
              {(data.strengths ?? []).slice(0, 2).map((item) => (
                <li key={item} className="text-sm text-muted-foreground">
                  <span className="text-ok">+</span> {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="bg-card px-5 py-3">
            <p className="measured text-xs font-medium uppercase tracking-wide text-muted-foreground">gaps</p>
            <ul className="mt-1.5 flex flex-col gap-1">
              {(data.gaps ?? []).slice(0, 2).map((item) => (
                <li key={item} className="text-sm text-muted-foreground">
                  <span className="text-bad">−</span> {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-border/50 px-5 py-3">
        <p className="measured truncate text-xs text-cool">
          {data.evaluated ?? data.email}
        </p>
        {data.model ? (
          <p className="measured text-xs text-muted-foreground">
            model: {data.model}
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border/50 px-5 py-3 text-sm">
        <Link
          href={`${detail}?tab=cv`}
          className="inline-flex items-center gap-1 text-primary hover:underline"
        >
          <FileTextIcon className="size-4" />
          CV
        </Link>
        {data.hasCoverLetter !== false ? (
          <Link
            href={`${detail}?tab=cover-letter`}
            className="inline-flex items-center gap-1 text-primary hover:underline"
          >
            <FileTextIcon className="size-4" />
            Cover letter
          </Link>
        ) : null}
        {actions ? (
          <div className="ms-auto flex items-center gap-2">{actions}</div>
        ) : null}
      </div>
    </article>
  );
}
