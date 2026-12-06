/**
 * Types and parsing for a stored AI assessment.
 *
 * The model writes one finding per Requirement. The database stores the
 * findings as JSON (plus the grouped lists for display), so the Recruiter UI
 * needs a tolerant parser: old rows and a malformed response must not break a
 * page. Keep this module free of React so server components can use it.
 */

export type AssessmentFinding = {
  requirementId: string;
  text: string;
  kind: "MUST" | "NICE";
  outcome: "MATCHED" | "NOT_SHOWN" | "UNCLEAR";
  quote: string | null;
  source: "CV" | "COVER_LETTER" | null;
  quoteVerified: boolean;
};

export type AssessmentData = {
  score: number;
  reasoning: string;
  findings: AssessmentFinding[];
  strengths?: string[];
  gaps?: string[];
  riskFactors?: string[];
  provider?: string;
  model?: string;
  evaluatorVersion?: string;
};

export function parseJsonArray(raw: string | null | undefined): unknown[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function parseList(raw: string | null | undefined): string[] {
  return parseJsonArray(raw).map(String);
}

export function parseFindings(
  raw: string | null | undefined,
): AssessmentFinding[] {
  return parseJsonArray(raw)
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const finding = item as Partial<AssessmentFinding>;
      if (
        typeof finding.requirementId !== "string" ||
        typeof finding.text !== "string" ||
        (finding.kind !== "MUST" && finding.kind !== "NICE") ||
        (finding.outcome !== "MATCHED" &&
          finding.outcome !== "NOT_SHOWN" &&
          finding.outcome !== "UNCLEAR")
      ) {
        return null;
      }
      return {
        requirementId: finding.requirementId,
        text: finding.text,
        kind: finding.kind,
        outcome: finding.outcome,
        quote: typeof finding.quote === "string" ? finding.quote : null,
        source:
          finding.source === "CV" || finding.source === "COVER_LETTER"
            ? finding.source
            : null,
        quoteVerified: finding.quoteVerified !== false,
      } satisfies AssessmentFinding;
    })
    .filter((finding): finding is AssessmentFinding => finding !== null);
}

export function sourceLabel(source: AssessmentFinding["source"]): string {
  if (source === "CV") return "CV";
  if (source === "COVER_LETTER") return "Cover letter";
  return "Source not stated";
}