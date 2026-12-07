import { TENANT_BRAND_SELECTOR, brandThemeCss } from "@/lib/brand-color";

/**
 * Applies a tenant's brand colour to everything inside it, in both themes.
 *
 * Nested instances override the outer one, so the public tenant layout can win
 * over whatever tenant the signed-in user last selected. The stylesheet is
 * built only from a validated hex colour, so it cannot carry markup.
 */
export default function TenantTheme({
  color,
  children,
}: {
  color: string | null | undefined;
  children: React.ReactNode;
}) {
  const css = brandThemeCss(color);
  if (!css) return <>{children}</>;

  return (
    <div className={`${TENANT_BRAND_SELECTOR.slice(1)} contents`}>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      {children}
    </div>
  );
}
