/** How the conversation with an Applicant reads. No database or server imports. */

const MAX_SUBJECT = 200;
/** Reply prefixes in English, Swedish/Norwegian/Danish and German. */
const REPLY_PREFIX = /^(\s*(re|sv|aw)\s*:\s*)+/i;

/** The subject of an answer: the earlier one with a single "Re:". */
export function replySubject(latest: string | undefined, jobTitle: string): string {
  const topic = latest?.replace(REPLY_PREFIX, "").trim();
  const subject = topic ? `Re: ${topic}` : `Your application – ${jobTitle}`;
  return subject.slice(0, MAX_SUBJECT);
}

/** Oldest first, the order a thread is read in. */
export function threadOrder<T extends { sentAt: string }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.sentAt.localeCompare(b.sentAt));
}

/** A stored body for reading: no stray indentation, at most one empty line. */
export function tidyBody(text: string): string {
  return text
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const LONG_LINES = 8;
const LONG_CHARACTERS = 500;
const PREVIEW_LINES = 6;
const PREVIEW_CHARACTERS = 400;
/** A break earlier than this would leave too little of the message to read. */
const PREVIEW_MINIMUM = 150;

/**
 * A long body in two parts: what is shown at once and what waits behind "Show
 * whole message". `rest` is empty when the body is short enough to show. The cut
 * falls at a line, else a sentence, else a word, since the parts are two blocks.
 */
export function splitBody(body: string): { start: string; rest: string } {
  const lines = body.split("\n");
  if (body.length <= LONG_CHARACTERS && lines.length <= LONG_LINES) return { start: body, rest: "" };

  let head = lines.slice(0, PREVIEW_LINES).join("\n");
  if (head.length > PREVIEW_CHARACTERS) {
    head = body.slice(0, PREVIEW_CHARACTERS);
    const sentence = Math.max(...[". ", "! ", "? "].map((end) => head.lastIndexOf(end))) + 1;
    const cut = [head.lastIndexOf("\n"), sentence, head.lastIndexOf(" ")].find((at) => at > PREVIEW_MINIMUM);
    if (cut !== undefined) head = head.slice(0, cut);
  }
  const start = head.trimEnd();
  return { start, rest: body.slice(start.length).replace(/^(?:[ \t]*\n| +)/, "") };
}

/** Who wrote an outbound mail, as the viewer would say it. */
export function outboundAuthor(sentBy: string | null, viewerEmail: string | null | undefined): string {
  if (!sentBy) return "Automatic";
  return sentBy === viewerEmail ? "You" : sentBy;
}
