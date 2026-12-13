"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { RejectionSkip } from "@/app/api/recruiter/todos/rejection/route";
import { fillTemplate, type MessageDraft } from "@/lib/message-layout";
import { STAGE_LABELS, type StageValue } from "@/lib/stages";
import {
  TODO_HELP,
  TODO_KINDS,
  TODO_LABELS,
  type Todo,
  type TodoKind,
} from "@/lib/todo-rules";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { NativeSelect } from "@/components/ui/native-select";

const SKIP_REASONS: Record<RejectionSkip["reason"], string> = {
  "opted-out": "opted out of email",
  "already-sent": "already sent a rejection",
  "not-found": "not found",
  failed: "failed to send",
};

function ageLabel(days: number): string {
  if (days === 0) return "today";
  return days === 1 ? "1 day" : `${days} days`;
}

async function patchStage(id: string, stage: StageValue): Promise<boolean> {
  const response = await fetch(`/api/recruiter/applications/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ stage }),
  });
  return response.ok;
}

export default function TodoList({
  todos,
  template,
}: {
  todos: Todo[];
  template: MessageDraft;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const pickedKind = TODO_KINDS.find((value) => value === params.get("kind")) ?? "ALL";

  function setKind(value: TodoKind | "ALL") {
    const url = new URL(window.location.href);
    if (value === "ALL") url.searchParams.delete("kind");
    else url.searchParams.set("kind", value);
    window.history.replaceState(null, "", url);
  }
  const [jobId, setJobId] = useState("");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [mailFor, setMailFor] = useState<string[] | null>(null);

  const counts = useMemo(() => {
    const result: Record<TodoKind, number> = {
      REPLY: 0,
      REVIEW_NEW: 0,
      CLOSE_OUT: 0,
      REJECTION_MAIL: 0,
      INTERVIEW_MAIL: 0,
      DECISION_DUE: 0,
    };
    for (const todo of todos) result[todo.kind] += 1;
    return result;
  }, [todos]);

  // A type that has been emptied (everything in it was done) falls back to All.
  const kind =
    pickedKind !== "ALL" && counts[pickedKind] === 0 ? "ALL" : pickedKind;

  const jobs = useMemo(() => {
    const byId = new Map<string, string>();
    for (const todo of todos) {
      byId.set(todo.jobId ?? "", todo.jobTitle ?? "General Position");
    }
    return [...byId.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [todos]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return todos.filter(
      (todo) =>
        (kind === "ALL" || todo.kind === kind) &&
        (jobId === "" || (todo.jobId ?? "") === jobId) &&
        (needle === "" ||
          todo.name.toLowerCase().includes(needle) ||
          todo.email.toLowerCase().includes(needle)),
    );
  }, [todos, kind, jobId, query]);

  // Only what is on screen counts as selected, so a filter cannot hide a recipient.
  const chosen = visible.filter((todo) => selected.has(todo.key));
  const chosenIds = [...new Set(chosen.map((todo) => todo.applicationId))];
  const allChosen = visible.length > 0 && chosen.length === visible.length;
  const toReject = [
    ...new Set(
      chosen
        .filter((todo) => todo.stage !== "REJECTED")
        .map((todo) => todo.applicationId),
    ),
  ];

  function toggle(key: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }

  function toggleAll() {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const todo of visible) {
        if (allChosen) next.delete(todo.key);
        else next.add(todo.key);
      }
      return next;
    });
  }

  async function moveTo(ids: string[], stage: StageValue) {
    if (busy || ids.length === 0) return;
    setBusy(true);
    try {
      const results = await Promise.all(ids.map((id) => patchStage(id, stage)));
      const done = results.filter(Boolean).length;
      if (done < ids.length) {
        toast.error(`Moved ${done} of ${ids.length}. Try the rest again.`);
      } else {
        toast.success(
          ids.length === 1
            ? `Moved to ${STAGE_LABELS[stage]}.`
            : `Moved ${done} to ${STAGE_LABELS[stage]}.`,
        );
      }
      setSelected(new Set());
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function dismiss(todo: Todo) {
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/recruiter/todos/dismiss", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId: todo.applicationId,
          kind: todo.kind,
        }),
      });
      if (!response.ok) throw new Error("Request failed");
      router.refresh();
    } catch {
      toast.error("Could not remove the to-do. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function afterMail() {
    setMailFor(null);
    setSelected(new Set());
    router.refresh();
  }

  if (todos.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          Nothing to do. No mail is waiting and no decision is overdue.
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <div
        className="flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Filter by type"
      >
        <Button
          variant={kind === "ALL" ? "default" : "outline"}
          aria-pressed={kind === "ALL"}
          onClick={() => setKind("ALL")}
        >
          All <span className="tabular-nums">{todos.length}</span>
        </Button>
        {TODO_KINDS.map((value) => (
          <Button
            key={value}
            variant={kind === value ? "default" : "outline"}
            aria-pressed={kind === value}
            disabled={counts[value] === 0 && kind !== value}
            onClick={() => setKind(value)}
          >
            {TODO_LABELS[value]}{" "}
            <span className="tabular-nums">{counts[value]}</span>
          </Button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Input
          aria-label="Search by name or email"
          placeholder="Search name or email" className="w-full sm:w-64"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <NativeSelect
          aria-label="Filter by listing"
          value={jobId}
          onChange={(event) => setJobId(event.target.value)}
        >
          <option value="">All listings</option>
          {jobs.map(([id, title]) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
        </NativeSelect>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4"
                checked={allChosen}
                disabled={visible.length === 0}
                onChange={toggleAll}
                aria-label="Select all shown"
              />
              {chosen.length > 0
                ? `${chosen.length} selected`
                : `Select all ${visible.length} shown`}
            </label>
            {chosen.length > 0 && (
              <div className="ms-auto flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  disabled={busy || toReject.length === 0}
                  onClick={() => moveTo(toReject, "REJECTED")}
                >
                  Move {toReject.length} to Rejected
                </Button>
                <Button
                  disabled={busy}
                  onClick={() => setMailFor(chosenIds)}
                >
                  Send rejection mail to {chosenIds.length}…
                </Button>
              </div>
            )}
          </div>

          {visible.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
              Nothing matches these filters.
            </p>
          ) : (
            <ul className="divide-y">
              {visible.map((todo) => (
                <li key={todo.key} className="flex items-start gap-3 px-4 py-3">
                  <input
                    type="checkbox"
                    className="mt-1 size-4"
                    checked={selected.has(todo.key)}
                    onChange={() => toggle(todo.key)}
                    aria-label={`Select ${todo.name}`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/recruiter/applications/${todo.applicationId}`}
                        className="font-medium hover:underline"
                      >
                        {todo.name}
                      </Link>
                      <Badge variant="secondary">
                        {TODO_LABELS[todo.kind]}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {todo.jobTitle ?? "General Position"} ·{" "}
                      {todo.kind === "REPLY"
                        ? `${STAGE_LABELS[todo.stage]}, replied ${todo.days === 0 ? "today" : `${ageLabel(todo.days)} ago`}`
                        : `${STAGE_LABELS[todo.stage]} for ${ageLabel(todo.days)}`}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {TODO_HELP[todo.kind]}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap justify-end gap-2">
                    <RowActions
                      todo={todo}
                      busy={busy}
                      onMove={(stage) => moveTo([todo.applicationId], stage)}
                      onMail={() => setMailFor([todo.applicationId])}
                    />
                    {todo.kind !== "REPLY" && (
                      <Button
                        variant="ghost"
                        disabled={busy}
                        onClick={() => dismiss(todo)}
                        aria-label={`Dismiss ${TODO_LABELS[todo.kind]} for ${todo.name}`}
                      >
                        Dismiss
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <RejectionMailDialog
        ids={mailFor}
        todos={todos}
        template={template}
        onClose={() => setMailFor(null)}
        onDone={afterMail}
      />
    </>
  );
}

function RowActions({
  todo,
  busy,
  onMove,
  onMail,
}: {
  todo: Todo;
  busy: boolean;
  onMove: (stage: StageValue) => void;
  onMail: () => void;
}) {
  switch (todo.kind) {
    case "REPLY":
      return (
        <Button asChild>
          <Link href={`/recruiter/applications/${todo.applicationId}?tab=messages`}>
            Read and reply
          </Link>
        </Button>
      );
    case "REVIEW_NEW":
      return (
        <>
          <Button asChild>
            <Link href={`/recruiter/applications/${todo.applicationId}`}>
              Open
            </Link>
          </Button>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => onMove("INTERVIEW")}
          >
            To Interview
          </Button>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => onMove("REJECTED")}
          >
            Reject
          </Button>
        </>
      );
    case "CLOSE_OUT":
      return (
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => onMove("REJECTED")}
        >
          Move to Rejected
        </Button>
      );
    case "REJECTION_MAIL":
      return (
        <Button disabled={busy} onClick={onMail}>
          Write rejection
        </Button>
      );
    case "INTERVIEW_MAIL":
      return (
        <Button asChild>
          <Link
            href={`/recruiter/applications/${todo.applicationId}?tab=messages&compose=interview`}
          >
            Write invitation
          </Link>
        </Button>
      );
    case "DECISION_DUE":
      return (
        <>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => onMove("HIRED")}
          >
            Hired
          </Button>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => onMove("REJECTED")}
          >
            Rejected
          </Button>
        </>
      );
  }
}

/** One rejection message for many applicants, with {name} and {job} filled in for each. */
function RejectionMailDialog({
  ids,
  todos,
  template,
  onClose,
  onDone,
}: {
  ids: string[] | null;
  todos: Todo[];
  template: MessageDraft;
  onClose: () => void;
  onDone: () => void;
}) {
  const [subject, setSubject] = useState(template.subject);
  const [body, setBody] = useState(template.body);
  const [sending, setSending] = useState(false);

  const recipients = useMemo(() => {
    const seen = new Set<string>();
    const result: Todo[] = [];
    for (const todo of todos) {
      if (!ids?.includes(todo.applicationId) || seen.has(todo.applicationId))
        continue;
      seen.add(todo.applicationId);
      result.push(todo);
    }
    return result;
  }, [ids, todos]);

  const first = recipients[0];
  const preview = first
    ? {
        subject: fillTemplate(subject, {
          name: first.name,
          job: first.jobTitle ?? "General Position",
        }),
        body: fillTemplate(body, {
          name: first.name,
          job: first.jobTitle ?? "General Position",
        }),
      }
    : null;

  async function send() {
    if (!ids || sending) return;
    setSending(true);
    try {
      const response = await fetch("/api/recruiter/todos/rejection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applicationIds: ids, subject, body }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        toast.error(data.error ?? "Could not send. Please try again.");
        return;
      }
      const skipped = (data.skipped ?? []) as RejectionSkip[];
      const counts = new Map<RejectionSkip["reason"], number>();
      for (const skip of skipped)
        counts.set(skip.reason, (counts.get(skip.reason) ?? 0) + 1);
      const extra = [...counts.entries()]
        .map(([reason, n]) => `${n} ${SKIP_REASONS[reason]}`)
        .join(", ");
      const sent = (data.sent ?? []).length;
      toast.success(
        `Sent ${sent} rejection ${sent === 1 ? "mail" : "mails"}${extra ? `. Left out: ${extra}` : ""}.`,
      );
      onDone();
    } catch {
      toast.error("Could not send. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <Dialog open={ids !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>
            Rejection mail to {recipients.length}{" "}
            {recipients.length === 1 ? "applicant" : "applicants"}
          </DialogTitle>
          <DialogDescription>
            {"{name}"} and {"{job}"} are filled in for each applicant. Anyone
            who opted out, or has already been sent a rejection, is left out.
            Sending does not move any card.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_16rem]">
          <div className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-sm font-medium">
              Subject
              <Input
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              Message
              <Textarea
                rows={8}
                value={body}
                onChange={(event) => setBody(event.target.value)}
              />
            </label>
            {preview && (
              <div className="max-h-40 overflow-y-auto rounded-md border bg-muted/40 p-3 text-sm">
                <p className="mb-1 text-xs font-medium text-muted-foreground">
                  Preview for {first.name}
                </p>
                <p className="font-medium">{preview.subject}</p>
                <p className="mt-1 whitespace-pre-wrap">{preview.body}</p>
              </div>
            )}
          </div>
          <div>
            <p className="mb-1 text-sm font-medium">Recipients</p>
            <ul className="max-h-80 overflow-y-auto rounded-md border text-sm">
              {recipients.map((todo) => (
                <li
                  key={todo.applicationId}
                  className="border-b px-3 py-2 last:border-b-0"
                >
                  <div className="truncate font-medium">{todo.name}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    {todo.jobTitle ?? "General Position"} ·{" "}
                    {STAGE_LABELS[todo.stage]}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={sending}>
            Cancel
          </Button>
          <Button
            onClick={send}
            disabled={
              sending ||
              recipients.length === 0 ||
              !subject.trim() ||
              !body.trim()
            }
          >
            {sending ? "Sending…" : `Send to ${recipients.length}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
