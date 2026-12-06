import { brandThemeVars } from "@/lib/brand-color";
import type { CSSProperties } from "react";

/**
 * Applies a tenant's brand colour to everything inside it.
 *
 * Nested instances override the outer one, so the public tenant layout can win
 * over whatever tenant the signed-in user last selected.
 */
export default function TenantTheme({
  color,
  children,
}: {
  color: string | null | undefined;
  children: React.ReactNode;
}) {
  const vars = brandThemeVars(color);
  if (!vars) return <>{children}</>;

  return (
    <div style={vars as CSSProperties} className="contents">
      {children}
    </div>
  );
}