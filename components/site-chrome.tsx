"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

// Routes that draw their own chrome (sidebar and inset header) through
// components/layout/authenticated-layout.tsx. The public header and footer are
// left out there, so the page does not get two headers. /demo is not one of
// them: it is a public page, and the app behind it is /recruiter.
const APP_ROUTE = /^\/(dashboard|recruiter|admin)(\/|$)/;

export default function SiteChrome({
  header,
  footer,
  children,
}: {
  header: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? "";
  if (APP_ROUTE.test(pathname)) return <>{children}</>;

  return (
    <div className="flex min-h-svh flex-col">
      {header}
      {children}
      {pathname !== "/" && footer}
    </div>
  );
}
