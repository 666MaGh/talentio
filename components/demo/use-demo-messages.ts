"use client";

import type { MessageAdapter } from "@/components/applicants/message-composer";
import { useDemoStore } from "@/components/demo/demo-store";
import type { DemoStarts } from "@/lib/demo-data";
import { useMemo } from "react";

/**
 * A message adapter that never leaves the browser: drafts come from the page,
 * and "sending" records the message in the visitor's own demo store.
 */
export function useDemoMessageAdapter(
  starts: DemoStarts,
  emailOf: (applicationId: string) => string,
): MessageAdapter {
  const { sendMessage, messages } = useDemoStore();

  return useMemo<MessageAdapter>(
    () => ({
      start: async (id, kind) => starts[id][kind],
      send: async (id, _kind, message) => {
        // A short pause, so it feels like a message going out.
        await new Promise((resolve) => window.setTimeout(resolve, 700));
        sendMessage({ applicationId: id, to: emailOf(id), ...message });
      },
      history: (id) =>
        messages
          .filter((m) => m.applicationId === id)
          .map((m) => ({ subject: m.subject, body: m.body, sentAt: m.sentAt }))
          .reverse(),
    }),
    [starts, emailOf, sendMessage, messages],
  );
}
