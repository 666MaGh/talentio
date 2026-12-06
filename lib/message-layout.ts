import { replySubject } from "@/lib/conversation";
import type { MessageKind } from "@/lib/message-kind";

/**
 * The messages a recruiter writes to an applicant by hand.
 *
 * The recruiter edits plain text; this turns it into the branded email. It has
 * no database or server imports, so the editor can show exactly the markup the
 * server will send.
 */

/** What wraps a message: who it is from and the applicant's own links. */
export type MessageFrame = {
  companyName: string;
  statusUrl: string;
  unsubscribeUrl: string;
};

/** Stands in for the booking link until the recruiter adds one. */
export const BOOKING_PLACEHOLDER = "[booking link]";

export type MessageDraft = { subject: string; body: string };

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** Turns bare http(s) links in already-escaped text into anchors. */
function linkify(escaped: string): string {
  return escaped.replace(/https?:\/\/[^\s<]+/g, (match) => {
    // Sentence punctuation after a link is not part of it.
    const trailing = /[.,;:!?)]+$/.exec(match)?.[0] ?? "";
    const url = trailing ? match.slice(0, -trailing.length) : match;
    return `<a href="${url}" style="color:#0f172a;">${url}</a>${trailing}`;
  });
}

const P = "font-size:15px;color:#374151;line-height:1.6;margin:0 0 16px;";

/** Plain text in, the email's HTML out. Everything typed is escaped. */
export function messageHtml(frame: MessageFrame, body: string): string {
  const paragraphs = body
    .replace(/\r\n/g, "\n")
    .trim()
    .split(/\n{2,}/)
    .filter(Boolean)
    .map(
      (paragraph) =>
        `<p style="${P}">${linkify(escapeHtml(paragraph)).replace(/\n/g, "<br>")}</p>`,
    )
    .join("\n    ");
  const company = escapeHtml(frame.companyName);

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"></head>
<body style="font-family:Inter,Arial,sans-serif;background:#f9fafb;margin:0;padding:40px 16px;">
  <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:8px;border:1px solid #e5e7eb;padding:40px;">
    <p style="font-size:12px;color:#9ca3af;margin:0 0 20px;text-transform:uppercase;letter-spacing:.05em;">${company}</p>
    ${paragraphs}
    <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0 20px;">
    <p style="font-size:12px;color:#9ca3af;margin:0;">Follow your application on your <a href="${escapeHtml(frame.statusUrl)}" style="color:#9ca3af;">status page</a>.</p>
  </div>
  <p style="font-size:11px;color:#9ca3af;margin-top:24px;text-align:center;">
    You received this email because you applied for a position via ${company}.<br>
    <a href="${escapeHtml(frame.unsubscribeUrl)}" style="color:#9ca3af;">Unsubscribe</a> from application updates.
  </p>
</body></html>`;
}

/** The text a recruiter starts from, before changing a word of it. */
export function draftMessage(
  kind: MessageKind,
  vars: {
    name: string;
    jobTitle: string;
    companyName: string;
    /** The organisation's booking link, when it has one. */
    bookingUrl?: string;
    /** The subject of the newest mail, which a reply answers. */
    latestSubject?: string;
  },
): MessageDraft {
  switch (kind) {
    // The recruiter's own words: nothing is written for them.
    case "REPLY":
      return { subject: replySubject(vars.latestSubject, vars.jobTitle), body: "" };
    case "INTERVIEW":
      return {
        subject: `Interview invitation – ${vars.jobTitle}`,
        body: `Hi ${vars.name},

We'd like to invite you to an interview for the ${vars.jobTitle} position. Please pick a time that suits you here:
${vars.bookingUrl ?? BOOKING_PLACEHOLDER}

If none of the times work, just reply to this email and we'll find another.

Kind regards,
${vars.companyName}`,
      };
    case "REJECTION":
      return {
        subject: `Update on your application – ${vars.jobTitle}`,
        body: `Hi ${vars.name},

Thank you for taking the time to apply for the ${vars.jobTitle} position. After careful consideration, we won't be moving forward with your application at this time.

We appreciate your interest in ${vars.companyName} and encourage you to apply for future opportunities.

Kind regards,
${vars.companyName}`,
      };
  }
}

/** A time the recruiter offers: a day, a start time and how long it lasts. */
export type ProposedSlot = {
  /** YYYY-MM-DD, as a date input gives it. */
  date: string;
  /** HH:MM, 24 hours. */
  time: string;
  minutes: number;
};

function slotStart(slot: ProposedSlot): Date {
  return new Date(`${slot.date}T${slot.time}`);
}

/** "Mon 7 Dec 2026, 10:00–10:45" in the viewer's own time zone. */
export function formatSlot(slot: ProposedSlot): string {
  const start = slotStart(slot);
  const end = new Date(start.getTime() + slot.minutes * 60_000);
  const day = start.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const clock = (d: Date) =>
    d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${day}, ${clock(start)}–${clock(end)}`;
}

/** Earliest first; the same time twice is offered once. */
export function sortSlots(slots: ProposedSlot[]): ProposedSlot[] {
  const seen = new Set<string>();
  return [...slots]
    .filter((s) => {
      const key = `${s.date}T${s.time}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return !Number.isNaN(slotStart(s).getTime());
    })
    .sort((a, b) => slotStart(a).getTime() - slotStart(b).getTime());
}

// The heading line and the "- " lines under it. The recruiter can edit around
// it; changing the offered times replaces just these lines.
const TIMES_BLOCK = /Proposed times[^\n]*:\n(?:- [^\n]*(?:\n|$))+/;

/**
 * The message text with the offered times written into it, or without them
 * when there are none. Any block written earlier is replaced, so adding and
 * removing times never leaves stale lines behind.
 */
export function withProposedTimes(
  body: string,
  slots: ProposedSlot[],
  timeZone: string,
): string {
  const cleaned = body
    .replace(TIMES_BLOCK, "")
    .replace(/\n{3,}/g, "\n\n");
  const sorted = sortSlots(slots);
  if (sorted.length === 0) return cleaned;

  const block = `Proposed times (${timeZone}):\n${sorted
    .map((s) => `- ${formatSlot(s)}`)
    .join("\n")}`;

  // Before the sign-off paragraph the draft ends with, else at the very end.
  const anchor = /(If none of the times work|Kind regards,)/.exec(cleaned);
  if (!anchor) return `${cleaned.trimEnd()}\n\n${block}`;
  return `${cleaned.slice(0, anchor.index)}${block}\n\n${cleaned.slice(anchor.index)}`;
}

/**
 * Fills {name} and {job} in a message written once for many applicants.
 * Anything else in braces is left as the recruiter wrote it.
 */
export function fillTemplate(
  text: string,
  vars: { name: string; job: string },
): string {
  return text.split("{name}").join(vars.name).split("{job}").join(vars.job);
}

/** The rejection draft with {name} and {job} left in, to send to many at once. */
export function rejectionTemplate(companyName: string): MessageDraft {
  return draftMessage("REJECTION", {
    name: "{name}",
    jobTitle: "{job}",
    companyName,
  });
}
