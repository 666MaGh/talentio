"use client";

import MessageComposer, {
  type MessageAdapter,
  type MessageTarget,
} from "@/components/applicants/message-composer";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export { apiMessageAdapter } from "@/components/applicants/message-composer";
export type {
  MessageAdapter,
  MessageKind,
  MessageStart,
  MessageTarget,
} from "@/components/applicants/message-composer";

/** The composer in a dialog, for sending from a card on the Board. */
export default function MessageDialog({
  target,
  adapter,
  onOpenChange,
  note,
}: {
  target: MessageTarget | null;
  adapter: MessageAdapter;
  onOpenChange: (open: boolean) => void;
  /** A line shown beside the send button, such as the demo's disclaimer. */
  note?: string;
}) {
  return (
    <Dialog open={target !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-4xl">
        {target && (
          <>
            <DialogHeader>
              <DialogTitle>Message {target.name}</DialogTitle>
              <DialogDescription>
                Write your own message, or start from a draft.
              </DialogDescription>
            </DialogHeader>
            <MessageComposer
              key={target.id}
              target={target}
              adapter={adapter}
              note={note}
              onSent={() => onOpenChange(false)}
            />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
