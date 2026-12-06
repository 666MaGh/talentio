"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { MessageKind } from "@/lib/message-kind";
import {
  BOOKING_PLACEHOLDER,
  formatSlot,
  messageHtml,
  sortSlots,
  withProposedTimes,
  type MessageFrame,
  type ProposedSlot,
} from "@/lib/message-layout";
import { cn } from "@/lib/utils";
import {
  CalendarPlusIcon,
  PaperPlaneTiltIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { NativeSelect } from "@/components/ui/native-select";

export type { MessageKind };

/** Where a message starts: a drafted subject and text the recruiter can change. */
export type MessageStart = {
  subject: string;
  body: string;
  canSend: boolean;
  /** Why it cannot be sent, or something worth knowing before sending. */
  note?: string;
  /** Needed to show the finished email. Null when no draft could be made. */
  frame: MessageFrame | null;
};

export type MessageContent = { subject: string; body: string };

export type SentMessageSummary = MessageContent & { sentAt: string };

/**
 * What the composer needs from its surroundings. The signed-in app talks to the
 * API; the demo answers from the page and from the visitor's own browser, so
 * the composer itself is the same in both.
 */
export type MessageAdapter = {
  start: (applicationId: string, kind: MessageKind) => Promise<MessageStart>;
  /** Throw an Error with a readable message when sending fails. */
  send: (
    applicationId: string,
    kind: MessageKind,
    message: MessageContent,
  ) => Promise<void>;
  /** Messages already sent to this applicant, newest first. */
  history?: (applicationId: string) => SentMessageSummary[];
};

export type MessageTarget = { id: string; name: string; email: string };

const KINDS: { id: MessageKind; label: string }[] = [
  { id: "REPLY", label: "New message" },
  { id: "INTERVIEW", label: "Invite to interview" },
  { id: "REJECTION", label: "Decline application" },
];

/** The adapter for the signed-in app. */
export const apiMessageAdapter: MessageAdapter = {
  async start(applicationId, kind) {
    const response = await fetch(
      `/api/recruiter/applications/${applicationId}/message?kind=${kind}`,
    );
    if (!response.ok) throw new Error("Could not load the message.");
    return (await response.json()) as MessageStart;
  },
  async send(applicationId, kind, message) {
    const response = await fetch(
      `/api/recruiter/applications/${applicationId}/message`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, ...message }),
      },
    );
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.error ?? "The message could not be sent.");
    }
  },
};

/**
 * Write and send a message to one applicant: your own words, or a draft you
 * change; check the finished email; send. Used in the Board's dialog and under
 * the conversation on the applicant's own page.
 */
export default function MessageComposer({
  target,
  adapter,
  note,
  onSent,
  kind: fixedKind,
  onCancel,
  sendLabel = "Send message",
  focusSignal = 0,
}: {
  target: MessageTarget;
  adapter: MessageAdapter;
  /** A line beside the send button, such as the demo's disclaimer. */
  note?: string;
  onSent?: () => void;
  /** Set when the surroundings have already chosen what is being written. */
  kind?: MessageKind;
  onCancel?: () => void;
  sendLabel?: string;
  /** Change it to move the cursor into the message. */
  focusSignal?: number;
}) {
  const [chosenKind, setChosenKind] = useState<MessageKind>("REPLY");
  const kind = fixedKind ?? chosenKind;
  const [starts, setStarts] = useState<
    Partial<Record<MessageKind, MessageStart>>
  >({});
  const [edits, setEdits] = useState<
    Partial<Record<MessageKind, MessageContent>>
  >({});
  const [failed, setFailed] = useState<MessageKind | null>(null);
  const [view, setView] = useState<"write" | "preview">("write");
  const [sending, setSending] = useState(false);
  const [slots, setSlots] = useState<ProposedSlot[]>([]);

  const start = starts[kind];

  useEffect(() => {
    if (starts[kind]) return;
    let cancelled = false;
    adapter
      .start(target.id, kind)
      .then((value) => {
        if (cancelled) return;
        setStarts((prev) => ({ ...prev, [kind]: value }));
        setFailed(null);
      })
      .catch(() => {
        if (!cancelled) setFailed(kind);
      });
    return () => {
      cancelled = true;
    };
  }, [adapter, target.id, kind, starts]);

  const content: MessageContent | null = start
    ? (edits[kind] ?? { subject: start.subject, body: start.body })
    : null;
  const edited = edits[kind] !== undefined;
  const history = adapter.history?.(target.id) ?? [];

  function change(patch: Partial<MessageContent>) {
    if (!content) return;
    setEdits((prev) => ({ ...prev, [kind]: { ...content, ...patch } }));
  }

  /** Offering times rewrites their block in the message; the rest stays as is. */
  function changeSlots(next: ProposedSlot[]) {
    const sorted = sortSlots(next);
    setSlots(sorted);
    if (!content) return;
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    setEdits((prev) => ({
      ...prev,
      INTERVIEW: {
        ...(prev.INTERVIEW ?? content),
        body: withProposedTimes(
          (prev.INTERVIEW ?? content).body,
          sorted,
          timeZone,
        ),
      },
    }));
  }

  const hasPlaceholder = content?.body.includes(BOOKING_PLACEHOLDER) ?? false;
  const canSend =
    !!start?.canSend &&
    !!content &&
    content.subject.trim() !== "" &&
    content.body.trim() !== "" &&
    !hasPlaceholder;

  async function send() {
    if (sending || !content || !canSend) return;
    setSending(true);
    try {
      await adapter.send(target.id, kind, content);
      toast.success(`Message sent to ${target.name}.`);
      setEdits((prev) => ({ ...prev, [kind]: undefined }));
      // The next draft is made again: a reply's subject follows the newest mail.
      setStarts((prev) => ({ ...prev, [kind]: undefined }));
      if (kind === "INTERVIEW") setSlots([]);
      setView("write");
      onSent?.();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "The message could not be sent.",
      );
    } finally {
      setSending(false);
    }
  }

  const fieldId = `message-${target.id}`;
  const ready = content !== null;

  useEffect(() => {
    if (focusSignal && ready) document.getElementById(`${fieldId}-body`)?.focus();
  }, [focusSignal, ready, fieldId]);

  return (
    <div className="flex flex-col gap-4">
      {!fixedKind && (
      <div
        role="radiogroup"
        aria-label="Message type"
        className="flex flex-wrap gap-2"
      >
        {KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            role="radio"
            aria-checked={kind === k.id}
            onClick={() => {
              setChosenKind(k.id);
              setView("write");
            }}
            className={cn(
              "rounded-md border px-3 py-1.5 text-sm font-medium transition-colors",
              kind === k.id
                ? "border-primary bg-primary/10 text-primary"
                : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {k.label}
          </button>
        ))}
      </div>
      )}

      {failed === kind ? (
        <p className="text-sm text-destructive">Could not load the message.</p>
      ) : !start || !content ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : (
        <>
          <div
            className={cn(
              "grid gap-6",
              kind === "INTERVIEW" && "lg:grid-cols-[minmax(0,1fr)_17rem]",
            )}
          >
            <div className="flex min-w-0 flex-col gap-4">
              <p className="text-sm text-muted-foreground">
                To <span className="text-foreground">{target.email}</span>
              </p>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${fieldId}-subject`}>Subject</Label>
                <Input
                  id={`${fieldId}-subject`}
                  value={content.subject}
                  maxLength={200}
                  onChange={(event) => change({ subject: event.target.value })}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor={`${fieldId}-body`}>Message</Label>
                  <div className="flex items-center gap-1 text-sm">
                    {edited && (
                      <button
                        type="button"
                        onClick={() => {
                          setEdits((prev) => ({ ...prev, [kind]: undefined }));
                          if (kind === "INTERVIEW") setSlots([]);
                        }}
                        className="rounded px-2 py-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        Start over
                      </button>
                    )}
                    {kind !== "REPLY" &&
                      (["write", "preview"] as const).map((v) => (
                        <button
                          key={v}
                          type="button"
                          aria-pressed={view === v}
                          disabled={v === "preview" && !start.frame}
                          onClick={() => setView(v)}
                          className={cn(
                            "rounded px-2 py-1 font-medium capitalize",
                            view === v
                              ? "bg-muted text-foreground"
                              : "text-muted-foreground hover:bg-muted hover:text-foreground",
                          )}
                        >
                          {v}
                        </button>
                      ))}
                  </div>
                </div>
                {view === "write" || !start.frame || kind === "REPLY" ? (
                  <Textarea
                    id={`${fieldId}-body`}
                    value={content.body}
                    rows={kind === "REPLY" ? 6 : 12}
                    maxLength={10_000}
                    placeholder="Write your message…"
                    onChange={(event) => change({ body: event.target.value })}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                        event.preventDefault();
                        void send();
                      }
                    }}
                    className={cn("font-sans text-base leading-relaxed", kind === "REPLY" ? "min-h-32" : "min-h-56")}
                  />
                ) : (
                  <iframe
                    title="Email preview"
                    sandbox=""
                    srcDoc={messageHtml(start.frame, content.body)}
                    className="h-80 w-full rounded-md border bg-white"
                  />
                )}
              </div>
            </div>
            {kind === "INTERVIEW" && (
              <ProposeTimes slots={slots} onChange={changeSlots} />
            )}
          </div>

          {(hasPlaceholder || start.note) && (
            <p
              className={cn(
                "text-sm",
                start.canSend && !hasPlaceholder
                  ? "text-muted-foreground"
                  : "text-destructive",
              )}
            >
              {hasPlaceholder
                ? `Replace ${BOOKING_PLACEHOLDER} with a real link before sending.`
                : start.note}
            </p>
          )}
        </>
      )}

      {!fixedKind && history.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium">Already sent</p>
          <ul className="text-sm text-muted-foreground">
            {history.map((m) => (
              <li
                key={`${m.subject}-${m.sentAt}`}
                className="flex justify-between gap-3"
              >
                <span className="truncate">{m.subject}</span>
                <span className="shrink-0 tabular-nums">
                  {new Date(m.sentAt).toLocaleTimeString("en-GB", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">{note}</p>
        <div className="flex flex-wrap gap-2">
          {onCancel && (
            <Button
              type="button"
              variant="ghost"
              disabled={sending}
              onClick={() => {
                setView("write");
                onCancel();
              }}
            >
              Cancel
            </Button>
          )}
          <Button onClick={send} disabled={sending || !canSend}>
            <PaperPlaneTiltIcon data-icon="inline-start" />
            {sending ? "Sending…" : sendLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

const DURATIONS = [30, 45, 60, 90];

/** Pick days and times to offer; they are written into the message text. */
function ProposeTimes({
  slots,
  onChange,
}: {
  slots: ProposedSlot[];
  onChange: (slots: ProposedSlot[]) => void;
}) {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("10:00");
  const [minutes, setMinutes] = useState(45);
  const today = new Date();
  const min = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

  function add() {
    if (!date || !time) return;
    onChange([...slots, { date, time, minutes }]);
  }

  return (
    <div className="flex h-fit flex-col gap-3 box border bg-muted/30 p-4">
      <div>
        <p className="text-sm font-medium">Propose times</p>
        <p className="text-sm text-muted-foreground">
          Added to the message. The applicant replies with the one that suits.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="propose-date" className="sr-only">
          Date
        </Label>
        <Input
          id="propose-date"
          type="date"
          value={date}
          min={min}
          onChange={(event) => setDate(event.target.value)}
        />
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label htmlFor="propose-time" className="sr-only">
              Start time
            </Label>
            <Input
              id="propose-time"
              type="time"
              value={time}
              step={900}
              onChange={(event) => setTime(event.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="propose-length" className="sr-only">
              Length
            </Label>
            <NativeSelect
              id="propose-length"
              value={minutes}
              onChange={(event) => setMinutes(Number(event.target.value))} className="w-full"
            >
              {DURATIONS.map((m) => (
                <option key={m} value={m}>
                  {m} min
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={add}
          disabled={!date || !time}
        >
          <CalendarPlusIcon data-icon="inline-start" />
          Add time
        </Button>
      </div>
      {slots.length > 0 && (
        <ul className="flex flex-col gap-1.5" aria-label="Proposed times">
          {slots.map((slot) => (
            <li
              key={`${slot.date}T${slot.time}`}
              className="flex items-center justify-between gap-2 rounded-md border bg-background px-2.5 py-1.5 text-sm"
            >
              <span className="tabular-nums">{formatSlot(slot)}</span>
              <button
                type="button"
                aria-label={`Remove ${formatSlot(slot)}`}
                onClick={() =>
                  onChange(
                    slots.filter(
                      (s) => !(s.date === slot.date && s.time === slot.time),
                    ),
                  )
                }
                className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <XIcon className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
