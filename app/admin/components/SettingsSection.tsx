"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CircleNotchIcon } from "@phosphor-icons/react";
import React, { useState, useTransition } from "react";

type Props = {
  settings: Record<string, string>;
  setSettings: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  flash: (msg: string, kind: "ok" | "err") => void;
};

export default function SettingsSection({ settings, setSettings, flash }: Props) {
  const [retentionDays, setRetentionDays] = useState(String(settings.RETENTION_DAYS ?? "90"));
  const [bookingUrl, setBookingUrl] = useState(settings.BOOKING_URL ?? "");
  const [isSavingSettings, startSavingSettings] = useTransition();

  function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    startSavingSettings(async () => {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          RETENTION_DAYS: Number(retentionDays),
          BOOKING_URL: bookingUrl,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const first = data.error?.fieldErrors
          ? (Object.values(data.error.fieldErrors).flat()[0] as string | undefined)
          : undefined;
        flash(first ?? (typeof data.error === "string" ? data.error : "Failed to save settings"), "err");
        return;
      }
      const data = await res.json();
      setSettings((prev) => ({
        ...prev,
        RETENTION_DAYS: String(data.RETENTION_DAYS),
        BOOKING_URL: data.BOOKING_URL ?? "",
      }));
      flash("Settings saved", "ok");
    });
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardDescription className="text-xs">
          Application records older than <strong>RETENTION_DAYS</strong> will be eligible for automated data scrubbing. This value is stored in the database and can be changed at any time.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSaveSettings} className="flex flex-col gap-4">
          <div className="flex items-end gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="retention-days" className="text-xs">Retention period (days)</Label>
              <Input id="retention-days" type="number" min={1} max={3650} required value={retentionDays} onChange={(e) => setRetentionDays(e.target.value)} className="w-28" />
            </div>
          </div>

          <div className="flex max-w-xl flex-col gap-1.5">
            <Label htmlFor="booking-url" className="text-xs">Interview booking link</Label>
            <Input
              id="booking-url"
              type="url"
              inputMode="url"
              placeholder="https://cal.example.com/your-team/interview"
              value={bookingUrl}
              onChange={(e) => setBookingUrl(e.target.value)}
             
            />
            <p className="text-xs text-muted-foreground leading-relaxed">
              Used in the interview invitation you send from the Board. Works
              with Cal.diy, Cal.com or any booking page. The applicant&apos;s
              name and email are added to the link so they do not type them
              again.
            </p>
          </div>

          <p className="text-xs text-muted-foreground leading-relaxed">
            Applications never move between Stages on their own. A recruiter
            moves them on the Board; the AI score only informs that decision.
          </p>

          <Button type="submit" className="self-start" disabled={isSavingSettings}>
            {isSavingSettings && <CircleNotchIcon className="size-4 animate-spin mr-1" />}
            Save
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
