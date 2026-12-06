"use client";

import { MoonIcon, SunIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

/**
 * The class on <html> is set before paint by the inline script in the root
 * layout, so the server cannot know the answer. Rendering an empty 16px slot
 * until after mount keeps the first client render identical to the server's
 * and lets this component read the truth from the DOM instead of guessing.
 */
export default function ThemeToggle() {
  const [dark, setDark] = useState<boolean | null>(null);

  useEffect(() => {
    // The class is set before paint by the inline script in the root layout,
    // so the first client render must match the server's (empty slot) and the
    // real value is only readable after mount. One extra render is the cost of
    // keeping hydration clean.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggle() {
    const next = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("theme", next ? "dark" : "light");
    setDark(next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={
        dark === null
          ? "Toggle colour theme"
          : dark
            ? "Switch to light mode"
            : "Switch to dark mode"
      }
      className="flex size-10 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
    >
      {dark === null ? (
        <span aria-hidden className="size-4" />
      ) : dark ? (
        <SunIcon className="size-4" />
      ) : (
        <MoonIcon className="size-4" />
      )}
    </button>
  );
}
