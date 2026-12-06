"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

// Routes that draw their own chrome (sidebar and inset header) through
// components/layout/authenticated-layout.tsx, or app/demo/layout.tsx for the demo. The public header and footer
// are left out there, so the page does not get two headers.
const APP_ROUTE = /^\/(dashboard|recruiter|admin|demo)(\/|$)/;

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
      {footer}
    </div>
  );
}
