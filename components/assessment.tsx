import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  sourceLabel,
  type AssessmentData,
  type AssessmentFinding,
} from "@/lib/assessment";
import { scoreBand, scoreColors } from "@/lib/scoring";

export {
  parseFindings,
  parseList,
  parseJsonArray,
  sourceLabel,
} from "@/lib/assessment";
export type { AssessmentData, AssessmentFinding } from "@/lib/assessment";

function FindingList({
  title,
  tone,
  findings,
  emptyLabel,
}: {
  title: string;
  tone: "ok" | "bad" | "cool";
  findings: AssessmentFinding[];
  emptyLabel: string;
}) {
  const titleColor =
    tone === "ok" ? "text-ok" : tone === "bad" ? "text-bad" : "text-cool";
  // Same marks as the applicant card: + for a strength, − for a gap.
  const mark = tone === "ok" ? "+" : tone === "bad" ? "−" : "?";

  if (findings.length === 0) {
    return (
      <div>
        <p className="mb-2 text-sm font-semibold text-muted-foreground">
          {title}
        </p>
        <p className="text-sm text-muted-foreground">{emptyLabel}</p>
      </div>
    );
  }

  return (
    <div>
      <p className={`mb-2 text-sm font-semibold ${titleColor}`}>{title}</p>
      <ul className="flex flex-col gap-3">
        {findings.map((finding) => (
          <li key={finding.requirementId} className="text-base">
            <span className={`font-semibold ${titleColor}`}>{mark}</span>{" "}
            <span className="font-medium">{finding.text}</span>{" "}
            <span className="text-sm uppercase tracking-wide text-muted-foreground">
              {finding.kind === "MUST" ? "Must have" : "Nice to have"}
            </span>
            {finding.quote && (
              <p className="mt-1 pl-4 text-base leading-relaxed text-foreground">
                “{finding.quote}”{" "}
                <span className="whitespace-nowrap text-sm uppercase tracking-wide text-cool">
                  {sourceLabel(finding.source)}
                </span>
                {finding.quoteVerified === false && (
                  <span className="ml-1 text-sm text-bad">
                    (quote not found verbatim)
                  </span>
                )}
              </p>
            )}
            {!finding.quote && finding.outcome === "NOT_SHOWN" && (
              <p className="mt-1 pl-4 text-sm text-muted-foreground">
                Not shown in the CV or cover letter.
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The Recruiter-facing view of one score: the band, the reasoning, and one
 * outcome per Requirement with the quote behind it. This is the auditable half
 * of the score, not a decision.
 */
export default function AssessmentView({
  assessment,
  reviewRequestedWithoutAi = false,
  compact = false,
}: {
  assessment: AssessmentData | null;
  reviewRequestedWithoutAi?: boolean;
  compact?: boolean;
}) {
  if (reviewRequestedWithoutAi) {
    return (
      <div className="box-in border border-primary/30 bg-primary/5 p-4">
        <p className="text-base font-medium">Review requested without AI</p>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          This Applicant asked for a review by a person. The AI score is hidden
          and no automated assessment is kept for this Application.
        </p>
      </div>
    );
  }

  if (!assessment) {
    return (
      <div className="box-in border border-dashed p-4">
        <p className="text-base font-medium">Not scored</p>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          No AI assessment has been saved for this Application. It may still be
          running, or the CV text could not be read. A recruiter can score it
          again.
        </p>
      </div>
    );
  }

  const band = scoreBand(assessment.score);
  const findings = assessment.findings;
  const strengths = findings.filter((finding) => finding.outcome === "MATCHED");
  const gaps = findings.filter((finding) => finding.outcome === "NOT_SHOWN");
  const risks = findings.filter((finding) => finding.outcome === "UNCLEAR");

  // Legacy evaluations have pros/cons but no findings.
  const legacyStrengths =
    findings.length === 0 ? (assessment.strengths ?? []) : [];
  const legacyGaps = findings.length === 0 ? (assessment.gaps ?? []) : [];

  return (
    <div className="flex flex-col gap-4">
      {!compact && (
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-end gap-2">
            <span
              className="text-4xl font-bold tabular-nums"
              style={{ color: scoreColors(assessment.score).text }}
            >
              {assessment.score}
            </span>
            <span className="pb-1 text-sm text-muted-foreground">/100</span>
          </div>
          <Badge variant="secondary" className="shrink-0 text-sm">
            {band.label}
          </Badge>
        </div>
      )}

      <div className="flex flex-col gap-1">
        <span className="text-xs text-muted-foreground/70">
          AI-generated summary — not verified
        </span>
        <p className="text-base leading-relaxed text-muted-foreground">
          {assessment.reasoning}
        </p>
      </div>

      {findings.length > 0 ? (
        <>
          <Separator />
          <FindingList
            title="Strengths"
            tone="ok"
            findings={strengths}
            emptyLabel="No requirement is matched."
          />
          <Separator />
          <FindingList
            title="Gaps"
            tone="bad"
            findings={gaps}
            emptyLabel="No requirement is missing."
          />
          <Separator />
          <FindingList
            title="Risk factors"
            tone="cool"
            findings={risks}
            emptyLabel="No requirement is unclear."
          />
        </>
      ) : (
        <>
          <Separator />
          {legacyStrengths.length > 0 && (
            <div>
              <p className="mb-2 text-sm font-semibold text-ok">Strengths</p>
              <ul className="flex flex-col gap-1">
                {legacyStrengths.map((item, index) => (
                  <li key={index} className="text-base">
                    <span className="font-semibold text-ok">+</span> {item}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {legacyGaps.length > 0 && (
            <>
              <Separator />
              <div>
                <p className="mb-2 text-sm font-semibold text-bad">Gaps</p>
                <ul className="flex flex-col gap-1">
                  {legacyGaps.map((item, index) => (
                    <li key={index} className="text-base">
                      <span className="font-semibold text-bad">−</span> {item}
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </>
      )}

      <Separator />
      <p className="text-sm leading-relaxed text-muted-foreground">
        {assessment.provider ?? "unknown"} · {assessment.model ?? "unknown"} ·
        evaluator {assessment.evaluatorVersion || "unknown"}
      </p>
    </div>
  );
}
