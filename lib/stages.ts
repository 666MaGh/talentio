/**
 * Board stages and the words used for them.
 *
 * The Board is the only thing that moves an Application between Stages. The AI
 * evaluation scores an Application; it never changes its Stage.
 */

/** The five stages, in Board order. */
export const STAGES = ["NEW", "INTERVIEW", "OFFER", "HIRED"] as const;

export type Stage = (typeof STAGES)[number];

/** Rejected Applications sit outside the Stages. */
export const STAGE_VALUES = [...STAGES, "REJECTED"] as const;

export type StageValue = (typeof STAGE_VALUES)[number];

export const STAGE_LABELS: Record<StageValue, string> = {
  NEW: "New",
  INTERVIEW: "Interview",
  OFFER: "Offer",
  HIRED: "Hired",
  REJECTED: "Rejected",
};

/** What the Applicant sees on their status page. */
export const APPLICANT_STATUS: Record<
  StageValue,
  { label: string; description: string }
> = {
  NEW: {
    label: "Application received",
    description:
      "Your application has been received and is in the queue for review.",
  },
  INTERVIEW: {
    label: "Interview",
    description: "Your application has moved to the interview stage.",
  },
  OFFER: {
    label: "Offer",
    description: "A recruiter will be in touch about the next steps.",
  },
  HIRED: {
    label: "Hired",
    description: "Congratulations — you have been hired.",
  },
  REJECTED: {
    // Deliberately not a rejection: no email is sent when an Application is
    // moved, so the status page must not be the first to say "no".
    label: "Under consideration",
    description:
      "Thank you for your application. We're keeping your profile on file for future opportunities.",
  },
};

export function isStageValue(value: string): value is StageValue {
  return (STAGE_VALUES as readonly string[]).includes(value);
}

export function stageBadgeVariant(
  stage: StageValue,
): "default" | "secondary" | "destructive" | "outline" {
  switch (stage) {
    case "HIRED":
    case "OFFER":
      return "default";
    case "REJECTED":
      return "destructive";
    case "INTERVIEW":
      return "secondary";
    default:
      return "outline";
  }
}

/**
 * One colour per stage for recruiter surfaces: amber New, blue Interview,
 * navy Offer, green Hired, red Rejected. Shared by the applicant card, the
 * All Applications list, the dashboard and Recent applications so a stage
 * reads the same colour everywhere it appears.
 */
export const STAGE_TONES: Record<StageValue, string> = {
  NEW: "border-warn/50 bg-warn-soft text-warn",
  INTERVIEW: "border-cool/40 bg-cool-soft text-cool",
  OFFER: "border-primary/30 bg-accent-soft text-primary",
  HIRED: "border-ok/40 bg-ok-soft text-ok",
  REJECTED: "border-bad/30 bg-bad-soft text-bad",
};

export function stageToneClass(stage: string): string {
  return isStageValue(stage)
    ? STAGE_TONES[stage]
    : "border-border bg-muted text-muted-foreground";
}

/** Stages that close an Application: the only ones allowed when a Job is archived. */
export const SETTLED_STAGES: readonly StageValue[] = ["HIRED", "REJECTED"];

export function isOpenStage(stage: string): boolean {
  return isStageValue(stage) && !SETTLED_STAGES.includes(stage);
}

/** Why archiving is refused, or null when every Application is settled. */
export function archiveBlockMessage(openCount: number): string | null {
  if (openCount <= 0) return null;
  return `This job still has ${openCount} ${openCount === 1 ? "application" : "applications"} that ${openCount === 1 ? "has" : "have"} not been hired or rejected yet. Move ${openCount === 1 ? "it" : "them"} to Hired or Rejected before archiving.`;
}