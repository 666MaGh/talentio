import TenantTheme from "@/components/tenant-theme";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";

/**
 * Branding for one tenant's public pages. Nested inside the root layout, so it
 * overrides the accent colour of whatever organisation the visitor's session
 * last selected — a public job board always shows its own brand.
 */
export default async function TenantLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const tenant = await prisma.tenant.findUnique({
    where: { slug },
    select: { primaryColor: true },
  });
  if (!tenant) notFound();

  return <TenantTheme color={tenant.primaryColor}>{children}</TenantTheme>;
}