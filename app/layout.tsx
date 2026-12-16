import CookieBanner from "@/components/cookie-banner";
import SiteChrome from "@/components/site-chrome";
import SiteFooter from "@/components/site-footer";
import SiteHeader from "@/components/site-header";
import TenantTheme from "@/components/tenant-theme";
import { Toaster } from "@/components/ui/sonner";
import { COMPANY_NAME } from "@/lib/brand";
import { getActiveTenant } from "@/lib/tenant";
import { Inter, Sora } from "next/font/google";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import AuthProvider from "./providers";

const sora = Sora({
  subsets: ["latin", "latin-ext"],
  variable: "--font-sora",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin", "latin-ext"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: `${COMPANY_NAME} — Automated Recruitment`,
  description: "Automated Recruitment Orchestration Engine",
  // Opt into the OS-level text size setting. Browsers that do not support it
  // ignore the tag; the layout already uses rem and unitless line heights.
  other: {
    "text-scale": "scale",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // The signed-in user's active organisation sets the accent colour for the
  // app pages. Public tenant pages override this from their own layout.
  // The sidebar and its auth lookups live in components/layout/authenticated-layout.tsx.
  const active = await getActiveTenant();

  return (
    <html lang="en" className={`${inter.variable} ${sora.variable}`}>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var t;"undefined"!==typeof localStorage&&(t=localStorage.getItem("theme"));t||(t=window.matchMedia&&window.matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light");document.documentElement.classList.toggle("dark",t==="dark")})()`,
          }}
        />
      </head>
      <body className="antialiased bg-background text-foreground">
        <TenantTheme color={active?.tenant.primaryColor}>
          <AuthProvider>
            <SiteChrome header={<SiteHeader />} footer={<SiteFooter />}>
              {children}
            </SiteChrome>
          </AuthProvider>
          <Toaster richColors={true} theme="dark" position="top-center" />
          <CookieBanner />
        </TenantTheme>
      </body>
    </html>
  );
}
