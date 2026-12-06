"use client";

import type { StageValue } from "@/lib/stages";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

/**
 * Everything a visitor changes in the demo lives here, in their own browser.
 * It is an overlay on the seeded data: a stage the visitor moved, a message
 * they "sent". Nothing is written to the server, and Reset throws it all away.
 */
export type SentMessage = {
  id: string;
  applicationId: string;
  to: string;
  subject: string;
  body: string;
  sentAt: string;
};

type Overlay = {
  stages: Record<string, StageValue>;
  messages: SentMessage[];
};

const KEY = "talentio-demo-v1";
const EMPTY: Overlay = { stages: {}, messages: [] };

type Store = {
  /** False on the server and on the first client render, so markup matches. */
  hydrated: boolean;
  /** Bumped by Reset, so views keyed on it start over from the seeded data. */
  resetCount: number;
  stageOf: (id: string, seeded: string) => string;
  setStage: (id: string, stage: StageValue) => void;
  messages: SentMessage[];
  sendMessage: (message: Omit<SentMessage, "id" | "sentAt">) => void;
  hasChanges: boolean;
  reset: () => void;
};

const Ctx = createContext<Store | null>(null);

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** The raw stored string, which is a stable snapshot until it changes. */
function getSnapshot(): string {
  try {
    return window.localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

// null on the server and during hydration, so the first client render matches.
const getServerSnapshot = (): string | null => null;

// Private mode or blocked storage: keep the overlay in memory for this visit.
let memoryFallback: string | null = null;

function writeRaw(raw: string) {
  try {
    window.localStorage.setItem(KEY, raw);
    memoryFallback = null;
  } catch {
    memoryFallback = raw;
  }
  listeners.forEach((listener) => listener());
}

function parse(raw: string | null): Overlay {
  if (!raw) return EMPTY;
  try {
    const parsed = JSON.parse(raw) as Partial<Overlay>;
    return {
      stages: parsed.stages ?? {},
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
    };
  } catch {
    return EMPTY;
  }
}

export function DemoStoreProvider({ children }: { children: ReactNode }) {
  const stored = useSyncExternalStore<string | null>(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  const [resetCount, setResetCount] = useState(0);

  const hydrated = stored !== null;
  const overlay = useMemo(
    () => parse(stored || memoryFallback),
    [stored],
  );

  const update = useCallback((fn: (prev: Overlay) => Overlay) => {
    const current = parse(getSnapshot() || memoryFallback);
    writeRaw(JSON.stringify(fn(current)));
  }, []);

  const value = useMemo<Store>(
    () => ({
      hydrated,
      resetCount,
      stageOf: (id, seeded) => overlay.stages[id] ?? seeded,
      setStage: (id, stage) =>
        update((prev) => ({ ...prev, stages: { ...prev.stages, [id]: stage } })),
      messages: overlay.messages,
      sendMessage: (message) =>
        update((prev) => ({
          ...prev,
          messages: [
            ...prev.messages,
            {
              ...message,
              id: `m-${Date.now()}-${prev.messages.length}`,
              sentAt: new Date().toISOString(),
            },
          ],
        })),
      hasChanges:
        Object.keys(overlay.stages).length > 0 || overlay.messages.length > 0,
      reset: () => {
        writeRaw(JSON.stringify(EMPTY));
        setResetCount((n) => n + 1);
      },
    }),
    [hydrated, resetCount, overlay, update],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDemoStore(): Store {
  const store = useContext(Ctx);
  if (!store) throw new Error("useDemoStore must be used inside DemoStoreProvider");
  return store;
}
