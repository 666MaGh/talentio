"use client";

import AddUserForm from "@/app/admin/components/AddUserForm";
import BrandingSection from "@/app/admin/components/BrandingSection";
import EmailTemplatesSection from "@/app/admin/components/EmailTemplatesSection";
import SettingsSection from "@/app/admin/components/SettingsSection";
import StatCard from "@/app/admin/components/StatCard";
import UsersSection from "@/app/admin/components/UsersSection";
import type { TemplateEntry, User } from "@/app/admin/types";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import Link from "next/link";
import PageHeader from "@/components/layout/page-header";
import { BriefcaseIcon, ChartBarIcon, ClipboardTextIcon, CoinsIcon, EnvelopeIcon, PaintBrushIcon, UserCircleIcon, UsersIcon } from "@phosphor-icons/react";
import { useState } from "react";

type Props = {
  currentUserId: string;
  tenant: { name: string; slug: string; primaryColor: string | null; logoUrl: string | null; heroHeadline: string; heroImageUrl: string | null; companyDescription: string; toneDescription: string };
  isSuperAdmin: boolean;
  aiUsage: { enabled: boolean; calls: number; tokens: number; billedUsd: number; capUsd: number };
  initialUsers: User[];
  initialSettings: Record<string, string>;
  initialTemplates: Record<string, TemplateEntry>;
  stats: { jobCount: number; applicationCount: number; evaluationCount: number };
};

export default function AdminPanel({ currentUserId, tenant, isSuperAdmin, aiUsage, initialUsers, initialSettings, initialTemplates, stats, }: Props) {
  const [users, setUsers] = useState<User[]>(initialUsers);
  const [settings, setSettings] = useState(initialSettings);
  const [templates, setTemplates] = useState<Record<string, TemplateEntry>>(initialTemplates);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function flash(msg: string, kind: "ok" | "err") {
    setSuccess(null);
    setError(null);
    if (kind === "ok") setSuccess(msg);
    else setError(msg);
    setTimeout(() => (kind === "ok" ? setSuccess(null) : setError(null)), 4000);
  }

  return (
    <div className="min-h-[89vh] bg-background">
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-8 px-4 py-6 md:px-8 md:py-8">
        <PageHeader
          title="Company settings"
          description="Branding, team and data settings for your company."
        />

        {success && (
          <Alert className="border-ok/30 bg-ok-soft">
            <AlertDescription className="text-ok">{success}</AlertDescription>
          </Alert>
        )}
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <section className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <PaintBrushIcon weight="duotone" className="size-5 text-primary" />
            <h2 className="text-base font-semibold">Branding</h2>
          </div>

          <BrandingSection tenant={tenant} flash={flash} />
        </section>

        <Separator />

        <section className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <ClipboardTextIcon weight="duotone" className="size-5 text-primary" />
            <h2 className="text-base font-semibold">Company Profile</h2>
          </div>

          <Card>
            <CardContent className="p-4 flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="company-description">About the company</Label>
                <textarea
                  id="company-description"
                  className="w-full min-h-[80px] rounded-md border bg-background px-3 py-2 text-sm resize-y"
                  placeholder="Tell applicants about your company — mission, culture, size, industry..."
                  defaultValue={tenant.companyDescription}
                  onChange={async (e) => {
                    const res = await fetch("/api/tenant", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ companyDescription: e.target.value }),
                    });
                    if (!res.ok) flash("Failed to save company description.", "err");
                    else flash("Company description saved.", "ok");
                  }}
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="tone-description">Ad voice / tone <span className="font-normal text-muted-foreground">(used by AI to write ads)</span></Label>
                <textarea
                  id="tone-description"
                  className="w-full min-h-[60px] rounded-md border bg-background px-3 py-2 text-sm resize-y"
                  placeholder="e.g. Professional but approachable, highlights teamwork and innovation. Avoid jargon."
                  defaultValue={tenant.toneDescription}
                  onChange={async (e) => {
                    const res = await fetch("/api/tenant", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ toneDescription: e.target.value }),
                    });
                    if (!res.ok) flash("Failed to save tone description.", "err");
                    else flash("Tone description saved.", "ok");
                  }}
                />
              </div>
            </CardContent>
          </Card>
        </section>

        <Separator />

        <div className="grid grid-cols-3 gap-4">
          <StatCard icon={<BriefcaseIcon weight="duotone" className="size-5 text-primary" />} label="Active Jobs" value={stats.jobCount} />
          <StatCard icon={<UsersIcon weight="duotone" className="size-5 text-primary" />} label="Applications" value={stats.applicationCount} />
          <StatCard icon={<ChartBarIcon weight="duotone" className="size-5 text-primary" />} label="Evaluations Run" value={stats.evaluationCount} />
        </div>

        <Separator />

        <section className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <CoinsIcon weight="duotone" className="size-5 text-primary" />
            <h2 className="text-base font-semibold">AI usage this month</h2>
          </div>
          <Card>
            <CardContent className="p-4 flex flex-wrap items-center justify-between gap-4">
              {aiUsage.enabled ? (
                <div className="tabular-nums text-sm">
                  <span className="text-2xl font-bold">${aiUsage.billedUsd.toFixed(aiUsage.billedUsd >= 10 ? 2 : 4)}</span>
                  <span className="text-muted-foreground"> of ${aiUsage.capUsd.toFixed(2)} · {aiUsage.calls} evaluations · {aiUsage.tokens.toLocaleString("en-US")} tokens</span>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">AI evaluation is not metered on this installation.</p>
              )}
              {isSuperAdmin && (
                <Link href="/admin/platform" className="text-sm underline">Platform settings</Link>
              )}
            </CardContent>
          </Card>
        </section>

        <Separator />

        <section className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <UserCircleIcon weight="duotone" className="size-5 text-primary" />
            <h2 className="text-base font-semibold">Team</h2>
          </div>

          <UsersSection users={users} setUsers={setUsers} currentUserId={currentUserId} flash={flash} />

          <AddUserForm onUserAdded={(user) => setUsers((prev) => [...prev, user])} flash={flash} />
        </section>

        <Separator />

        <section className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <ClipboardTextIcon weight="duotone" className="size-5 text-primary" />
            <h2 className="text-base font-semibold">Data Retention</h2>
          </div>

          <SettingsSection settings={settings} setSettings={setSettings} flash={flash} />
        </section>

        <Separator />

        <section className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <EnvelopeIcon weight="duotone" className="size-5 text-primary" />
            <h2 className="text-base font-semibold">Email Templates</h2>
          </div>

          <EmailTemplatesSection templates={templates} setTemplates={setTemplates} flash={flash} />
        </section>
      </main>
    </div>
  );
}
