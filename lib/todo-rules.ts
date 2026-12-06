import type { StageValue } from "./stages";

/**
 * The Recruiter's to-do list, as plain rules with no database in them.
 * Nothing here is stored except a dismissal: each
 * to-do is worked out from where Applications stand and which mails went out,
 * so doing the thing (sending the mail, moving the card) is what removes it.
 */
export const TODO_KINDS = [
  "REPLY",
  "REVIEW_NEW",
  "CLOSE_OUT",
  "REJECTION_MAIL",
  "INTERVIEW_MAIL",
  "DECISION_DUE",
] as const;
export type TodoKind = (typeof TODO_KINDS)[number];

export const TODO_LABELS: Record<TodoKind, string> = {
  REPLY: "New reply",
  REVIEW_NEW: "New application",
  CLOSE_OUT: "Position filled",
  REJECTION_MAIL: "Send rejection",
  INTERVIEW_MAIL: "Send interview invite",
  DECISION_DUE: "Decision overdue",
};

/** What the Recruiter is asked to do, as a sentence under the name. */
export const TODO_HELP: Record<TodoKind, string> = {
  REPLY:
    "Answered a message and nobody has read it. Opening the conversation clears this.",
  REVIEW_NEW:
    "Has not been looked at yet. Open it, then move it on or reject it.",
  CLOSE_OUT:
    "Someone else was hired for this listing. Reject this application and tell the applicant.",
  REJECTION_MAIL: "Rejected, but no rejection mail has been sent.",
  INTERVIEW_MAIL: "In Interview, but no invitation has been sent.",
  DECISION_DUE: "Has been waiting for a decision.",
};

/** Days in Interview or Offer before a decision counts as overdue. */
export const DECISION_DUE_DAYS = 7;

export type TodoSource = {
  id: string;
  name: string;
  email: string;
  stage: StageValue;
  jobId: string | null;
  jobTitle: string | null;
  appliedAt: Date;
  stageChangedAt: Date | null;
  emailOptOut: boolean;
  /** EmailLog types already sent to this applicant. */
  sentMail: string[];
  /** Kinds the Recruiter dropped. */
  dismissed: string[];
  /** When the oldest unread reply from the applicant arrived, if any. */
  unreadSince?: Date | null;
};

export type Todo = {
  key: string;
  kind: TodoKind;
  applicationId: string;
  name: string;
  email: string;
  jobId: string | null;
  jobTitle: string | null;
  stage: StageValue;
  /** When the situation began, ISO. Rows sort oldest first. */
  since: string;
  /** Whole days since then. */
  days: number;
};

const DAY = 24 * 60 * 60 * 1000;

/** The to-dos the sources add up to, most urgent kind first, oldest first. */
export function computeTodos(sources: TodoSource[], now: Date): Todo[] {
  const jobsWithHire = new Set(
    sources
      .filter((source) => source.stage === "HIRED" && source.jobId)
      .map((source) => source.jobId),
  );

  const todos: Todo[] = [];
  for (const source of sources) {
    const since = source.stageChangedAt ?? source.appliedAt;
    const base = {
      applicationId: source.id,
      name: source.name,
      email: source.email,
      jobId: source.jobId,
      jobTitle: source.jobTitle,
      stage: source.stage,
      since: since.toISOString(),
      days: Math.max(0, Math.floor((now.getTime() - since.getTime()) / DAY)),
    };
    const add = (kind: TodoKind) => {
      if (source.dismissed.includes(kind)) return;
      todos.push({ ...base, kind, key: `${source.id}:${kind}` });
    };

    // A reply is not dropped: reading it is what clears it, so a dismissal of
    // an earlier one never hides a later one.
    if (source.unreadSince) {
      const replied = source.unreadSince;
      todos.push({
        ...base,
        kind: "REPLY",
        key: `${source.id}:REPLY`,
        since: replied.toISOString(),
        days: Math.max(0, Math.floor((now.getTime() - replied.getTime()) / DAY)),
      });
    }

    const open =
      source.stage === "NEW" ||
      source.stage === "INTERVIEW" ||
      source.stage === "OFFER";
    const filled =
      open && source.jobId !== null && jobsWithHire.has(source.jobId);

    if (filled) add("CLOSE_OUT");

    // Anything still in New is waiting for a first look; moving it removes it.
    if (source.stage === "NEW" && !filled) add("REVIEW_NEW");

    if (
      source.stage === "REJECTED" &&
      !source.emailOptOut &&
      !source.sentMail.includes("REJECTED")
    ) {
      add("REJECTION_MAIL");
    }

    if (
      source.stage === "INTERVIEW" &&
      !filled &&
      !source.emailOptOut &&
      !source.sentMail.includes("SHORTLISTED")
    ) {
      add("INTERVIEW_MAIL");
    }

    if (
      (source.stage === "INTERVIEW" || source.stage === "OFFER") &&
      !filled &&
      base.days >= DECISION_DUE_DAYS
    ) {
      add("DECISION_DUE");
    }
  }

  return todos.sort(
    (a, b) =>
      TODO_KINDS.indexOf(a.kind) - TODO_KINDS.indexOf(b.kind) ||
      a.since.localeCompare(b.since),
  );
}
