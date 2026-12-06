"use client";

import { Button } from "@/components/ui/button";
import { ListIcon, SquaresFourIcon } from "@phosphor-icons/react";
import { useCallback, useSyncExternalStore } from "react";

export type ViewMode = "cards" | "list";

const KEY = "talentio-applications-view";
const listeners = new Set<() => void>();
let unsavedMode: ViewMode | undefined;

function read(): ViewMode {
  if (unsavedMode) return unsavedMode;
  try {
    return window.localStorage.getItem(KEY) === "list" ? "list" : "cards";
  } catch {
    return "cards";
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/**
 * Cards or list, remembered in this browser and shared between the real app
 * and the demo. Cards on the server, so a first visit always starts there.
 */
export function useViewMode(): [ViewMode, (mode: ViewMode) => void] {
  const mode = useSyncExternalStore(subscribe, read, () => "cards" as ViewMode);
  const set = useCallback((next: ViewMode) => {
    try {
      window.localStorage.setItem(KEY, next);
      unsavedMode = undefined;
    } catch {
      unsavedMode = next;
    }
    listeners.forEach((listener) => listener());
  }, []);
  return [mode, set];
}

const OPTIONS: { id: ViewMode; label: string; icon: typeof ListIcon }[] = [
  { id: "cards", label: "Cards", icon: SquaresFourIcon },
  { id: "list", label: "List", icon: ListIcon },
];

export function ViewToggle({
  mode,
  onChange,
}: {
  mode: ViewMode;
  onChange: (mode: ViewMode) => void;
}) {
  return (
    <div role="group" aria-label="View" className="flex flex-wrap gap-2">
      {OPTIONS.map(({ id, label, icon: Icon }) => (
        <Button
          key={id}
          type="button"
          variant={mode === id ? "default" : "outline"}
          aria-pressed={mode === id}
          onClick={() => onChange(id)}
        >
          <Icon data-icon="inline-start" />
          {label}
        </Button>
      ))}
    </div>
  );
}
