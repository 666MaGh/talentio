import { htmlToText, stripQuotedReply } from "@/lib/mail-text";
import { findReplyTarget } from "@/lib/reply-address";

/** What the provider's "mail received" webhook tells us, before the body is fetched. */
export type InboundEvent = {
  email_id: string;
  to?: string[];
  cc?: string[];
  bcc?: string[];
  received_for?: string[];
};

/** The mail itself, as fetched from the provider. */
export type ReceivedMail = {
  from: string;
  to: string[];
  subject: string;
  text: string | null;
  html: string | null;
};

export type StoredReply = {
  tenantId: string;
  applicationId: string;
  fromAddr: string;
  toAddr: string;
  subject: string;
  text: string;
  resendId: string;
};

export type InboundDeps = {
  /** Whether this mail was stored already, so a retried webhook does nothing. */
  alreadyStored: (emailId: string) => Promise<boolean>;
  findApplication: (id: string) => Promise<{ id: string; tenantId: string; email: string } | null>;
  fetchMail: (emailId: string) => Promise<ReceivedMail | null>;
  /** Returns false when the unique id was already taken by a concurrent delivery. */
  store: (row: StoredReply) => Promise<boolean>;
  notify: (row: StoredReply) => Promise<void>;
};

export type InboundOutcome =
  | "stored"
  | "duplicate"
  | "unknown-address"
  | "unknown-application"
  | "fetch-failed"
  | "sender-mismatch";

const MAX_TEXT = 20_000;

/** The bare address of a From header like "Ada <ada@example.com>". */
function fromAddress(from: string): string {
  const open = from.lastIndexOf("<");
  if (open !== -1 && from.endsWith(">")) return from.slice(open + 1, -1);
  return from;
}

/**
 * Files an applicant's reply on its application. The address it was sent to
 * says which application; nothing else is trusted. Returns what happened so the
 * webhook can answer: only "fetch-failed" should make the provider retry.
 */
export async function processInboundMail(
  event: InboundEvent,
  deps: InboundDeps,
): Promise<InboundOutcome> {
  const target = findReplyTarget([
    ...(event.to ?? []),
    ...(event.received_for ?? []),
    ...(event.cc ?? []),
    ...(event.bcc ?? []),
  ]);
  if (!target) return "unknown-address";

  if (await deps.alreadyStored(event.email_id)) return "duplicate";

  const application = await deps.findApplication(target.applicationId);
  if (!application) return "unknown-application";

  const mail = await deps.fetchMail(event.email_id);
  if (!mail) return "fetch-failed";

  // The HMAC-signed reply address proves the mail went to the right
  // application, not that the sender is the applicant. A From that does not
  // match the application's email is filed under someone else's name, so it
  // is dropped rather than stored.
  if (fromAddress(mail.from).trim().toLowerCase() !== application.email.trim().toLowerCase()) {
    return "sender-mismatch";
  }

  const body = mail.text?.trim() ? mail.text : htmlToText(mail.html ?? "");
  const row: StoredReply = {
    tenantId: application.tenantId,
    applicationId: application.id,
    fromAddr: mail.from,
    toAddr: target.address,
    subject: mail.subject || "(no subject)",
    text: stripQuotedReply(body).slice(0, MAX_TEXT),
    resendId: event.email_id,
  };

  if (!(await deps.store(row))) return "duplicate";
  await deps.notify(row);
  return "stored";
}
