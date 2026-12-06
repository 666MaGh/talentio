"use client";

import MessageComposer, {
  type MessageAdapter,
  type MessageKind,
  type MessageTarget,
} from "@/components/applicants/message-composer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { splitBody, threadOrder, tidyBody } from "@/lib/conversation";
import { cn } from "@/lib/utils";
import { ArrowBendUpLeftIcon, PencilSimpleIcon } from "@phosphor-icons/react";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";

/**
 * One mail in the conversation. The body is shown when it was kept. `from` and
 * `unread` are set for what the applicant wrote; everything else is outbound.
 */
export type SentItem = {
  id: string;
  subject: string;
  body?: string;
  sentAt: string;
  direction?: "in" | "out";
  from?: string;
  unread?: boolean;
  /** Who wrote an outbound mail, as the viewer would say it. "You" if absent. */
  author?: string;
};

const when = (iso: string): string =>
  new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

const never = (): (() => void) => () => {};

/** Whether "Find in page" can open hidden text. The server assumes it can. */
function useFindInHiddenText(): boolean {
  return useSyncExternalStore(
    never,
    () => "onbeforematch" in HTMLElement.prototype,
    () => true,
  );
}

/**
 * A mail's text. The end of a long one is hidden so that "Find in page" still
 * searches it and opens it. Where the browser cannot do that, it all shows.
 */
function Body({ text }: { text: string }): React.ReactElement {
  const [whole, setWhole] = useState(false);
  const foldable = useFindInHiddenText();
  const restRef = useRef<HTMLDivElement>(null);
  const restId = useId();
  const { start, rest } = splitBody(text);
  const folded = rest !== "" && foldable && !whole;

  useEffect(() => {
    const element = restRef.current;
    if (!element) return;
    const reveal = (): void => setWhole(true);
    element.addEventListener("beforematch", reveal);
    // React 18 would write hidden="until-found" as a plain hidden.
    if (folded) element.setAttribute("hidden", "until-found");
    return () => element.removeEventListener("beforematch", reveal);
  }, [folded]);

  return (
    <>
      <div className="whitespace-pre-wrap break-words text-base">
        <p>{start}</p>
        {rest && (
          <div id={restId} ref={restRef} hidden={folded}>
            {rest}
          </div>
        )}
      </div>
      {rest && foldable && (
        <button
          type="button"
          aria-expanded={whole}
          aria-controls={restId}
          onClick={() => setWhole((value) => !value)}
          className="w-fit text-sm font-medium text-primary hover:underline"
        >
          {whole ? "Show less" : "Show whole message"}
        </button>
      )}
    </>
  );
}

function Mail({ item, applicantName }: { item: SentItem; applicantName: string }): React.ReactElement {
  const inbound = item.direction === "in";
  const body = item.body ? tidyBody(item.body) : "";

  return (
    <li className={cn("flex", inbound ? "justify-start" : "justify-end")}>
      <article
        data-direction={inbound ? "in" : "out"}
        className={cn(
          "box-in flex w-full max-w-xl flex-col gap-2 border p-4",
          inbound ? "bg-muted" : "border-primary/25 bg-primary/5",
        )}
      >
        <header className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="text-sm font-semibold">
            {inbound ? applicantName : (item.author ?? "You")}
            {item.unread && <span className="ml-2 text-primary">New</span>}
          </span>
          <time dateTime={item.sentAt} className="text-sm tabular-nums text-muted-foreground">
            {when(item.sentAt)}
          </time>
        </header>
        <p className="text-sm text-muted-foreground">{item.subject}</p>
        {body && <Body text={body} />}
      </article>
    </li>
  );
}

const TITLES: Record<MessageKind, string> = {
  REPLY: "New message",
  INTERVIEW: "Invite to interview",
  REJECTION: "Decline application",
};

/**
 * The thread with one applicant, oldest first, and under it the ways to answer.
 * Nothing is written for the recruiter until they pick a draft themselves.
 */
export default function Conversation({
  target,
  items,
  adapter,
  note,
  onSent,
  initialDraft,
}: {
  target: MessageTarget;
  items: SentItem[];
  adapter: MessageAdapter;
  note?: string;
  onSent?: () => void;
  initialDraft?: MessageKind;
}): React.ReactElement {
  const [kind, setKind] = useState<MessageKind | null>(initialDraft ?? null);
  const [open, setOpen] = useState(initialDraft !== undefined);
  const [focusSignal, setFocusSignal] = useState(initialDraft ? 1 : 0);

  // The link asked for the draft once: a reload must not make a sent mail look unsent.
  useEffect(() => {
    if (!initialDraft) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("compose");
    window.history.replaceState(null, "", url);
  }, [initialDraft]);

  const thread = threadOrder(items);
  const answering = thread.at(-1)?.direction === "in";
  const firstName = target.name.trim().split(/\s+/)[0];

  function write(next: MessageKind): void {
    setKind(next);
    setOpen(true);
    setFocusSignal((value) => value + 1);
  }

  const title = kind === "REPLY" && answering ? `Reply to ${firstName}` : kind ? TITLES[kind] : "";

  return (
    <Card className="gap-4">
      <h2 className="text-base font-semibold">Conversation</h2>
      {thread.length === 0 ? (
        <p className="text-sm text-muted-foreground">No messages with {firstName} yet.</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {thread.map((item) => (
            <Mail key={item.id} item={item} applicantName={target.name} />
          ))}
        </ol>
      )}

      {!open && (
        <div className="flex flex-wrap gap-2 border-t pt-4">
          <Button type="button" onClick={() => write("REPLY")}>
            {answering ? (
              <ArrowBendUpLeftIcon data-icon="inline-start" />
            ) : (
              <PencilSimpleIcon data-icon="inline-start" />
            )}
            {answering ? "Reply" : "New message"}
          </Button>
          <Button type="button" variant="outline" onClick={() => write("INTERVIEW")}>
            Invite to interview
          </Button>
          <Button type="button" variant="outline" onClick={() => write("REJECTION")}>
            Decline application
          </Button>
        </div>
      )}

      {/* Kept mounted once used, so closing the box does not lose what was typed. */}
      {kind && (
        <section aria-label={title} hidden={!open} className={cn("flex-col gap-4 border-t pt-4", open && "flex")}>
          <h3 className="text-base font-semibold">{title}</h3>
          <MessageComposer
            target={target}
            adapter={adapter}
            note={note}
            kind={kind}
            focusSignal={focusSignal}
            sendLabel={kind === "REPLY" && answering ? "Send reply" : "Send message"}
            onCancel={() => setOpen(false)}
            onSent={() => {
              setOpen(false);
              onSent?.();
            }}
          />
        </section>
      )}
    </Card>
  );
}
