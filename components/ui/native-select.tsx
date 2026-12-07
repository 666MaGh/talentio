import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * A native <select> that matches Button and Input at 40px. Use it instead of
 * a bare <select> so heights never drift.
 */
function NativeSelect({
  className,
  ...props
}: React.ComponentProps<"select">) {
  return (
    <select
      data-slot="native-select"
      className={cn(
        "h-10 rounded-[var(--box-radius)] select-chevron ps-3 pe-9 border border-input bg-background text-sm text-foreground shadow-xs outline-none transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30",
        className
      )}
      {...props}
    />
  )
}

export { NativeSelect }
