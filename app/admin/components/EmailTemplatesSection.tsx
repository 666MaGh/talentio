"use client";

import type { TemplateEntry } from "@/app/admin/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  interpolatePreview,
  SAMPLE_TEMPLATE_VARS,
  TEMPLATE_VARIABLES,
  unknownTemplateVariables,
} from "@/lib/template-variables";
import { CircleNotchIcon, EyeIcon } from "@phosphor-icons/react";
import React, { useState, useTransition } from "react";

type Props = {
  templates: Record<string, TemplateEntry>;
  setTemplates: React.Dispatch<React.SetStateAction<Record<string, TemplateEntry>>>;
  flash: (msg: string, kind: "ok" | "err") => void;
};

const EMAIL_TYPES = [
  { key: "APPLIED", label: "Application Received", description: "Sent immediately when an applicant submits their application." },
  { key: "SHORTLISTED", label: "Application Shortlisted", description: "Used when a recruiter sends an applicant an update. Nothing is sent automatically." },
  { key: "REJECTED", label: "Application Rejected", description: "Used when a recruiter rejects an application. Nothing is sent automatically." },
  { key: "ACCEPTED", label: "Application Accepted", description: "Used when a recruiter moves an application to Offer or Hired. Nothing is sent automatically." },
  { key: "DATA_RETENTION_WARNING", label: "Data Retention Warning", description: "Sent 7 days before an applicant's data is deleted (GDPR). Always sent regardless of opt-out." },
] as const;

export default function EmailTemplatesSection({ templates, setTemplates, flash }: Props) {
  const [activeTemplate, setActiveTemplate] = useState<string | null>(null);
  const [editSubject, setEditSubject] = useState("");
  const [editBody, setEditBody] = useState("");
  const [isSavingTemplate, startSavingTemplate] = useTransition();
  const [showPreview, setShowPreview] = useState(false);

  // A mistyped {{variable}} is caught live, before saving.
  const unknownVars = unknownTemplateVariables(`${editSubject}\n${editBody}`);

  function openTemplate(key: string) {
    setActiveTemplate(key);
    setEditSubject(templates[key]?.subject ?? "");
    setEditBody(templates[key]?.body ?? "");
  }

  /** Inserts a variable at the cursor, so an admin never has to type the braces. */
  function insertVariable(field: "subject" | "body", name: string) {
    if (!activeTemplate) return;
    const token = `{{${name}}}`;
    const el = document.getElementById(
      `${field}-${activeTemplate}`,
    ) as HTMLInputElement | HTMLTextAreaElement | null;
    const value = field === "subject" ? editSubject : editBody;
    const setValue = field === "subject" ? setEditSubject : setEditBody;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    setValue(value.slice(0, start) + token + value.slice(end));
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      const caret = start + token.length;
      el.setSelectionRange(caret, caret);
    });
  }

  function handleSaveTemplate(e: React.FormEvent) {
    e.preventDefault();
    if (!activeTemplate) return;
    if (unknownVars.length > 0) {
      flash(`Fix the unknown variable${unknownVars.length > 1 ? "s" : ""} first.`, "err");
      return;
    }
    startSavingTemplate(async () => {
      const res = await fetch(`/api/admin/email-templates/${activeTemplate}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: editSubject, body: editBody }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        flash(data.error ?? "Failed to save template", "err");
        return;
      }
      // The server returns the cleaned template (repaired markup, trimmed subject).
      const saved = (await res.json()) as { subject: string; body: string };
      setEditSubject(saved.subject);
      setEditBody(saved.body);
      setTemplates((prev) => ({
        ...prev,
        [activeTemplate]: { subject: saved.subject, body: saved.body },
      }));
      flash("Template saved", "ok");
    });
  }

  function variableChips(field: "subject" | "body") {
    return (
      <div className="flex flex-wrap gap-1.5">
        {TEMPLATE_VARIABLES.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => insertVariable(field, name)}
            title={`Insert {{${name}}}`}
            className="rounded border border-border bg-muted px-2 py-1 text-xs font-mono text-muted-foreground transition-colors hover:border-primary hover:text-primary"
          >
            {`{{${name}}}`}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-xs text-muted-foreground -mt-2">
        Customise the emails sent to applicants. Click a variable to insert it — the
        editor checks for typos and repairs broken markup when you save.
      </p>

      <div className="grid grid-cols-1 gap-2">
        {EMAIL_TYPES.map(({ key, label, description }) => (
          <Card key={key} className={`cursor-pointer transition-colors ${activeTemplate === key ? "border-primary" : "hover:border-muted-foreground/40"}`} onClick={() => openTemplate(key)}>
            <CardHeader className="py-3 px-4">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-sm font-medium">{label}</CardTitle>
                  <CardDescription className="text-xs mt-0.5">{description}</CardDescription>
                </div>
                {templates[key]?.subject ? (
                  <Badge variant="secondary" className="text-xs shrink-0 ml-4">Configured</Badge>
                ) : (
                  <Badge variant="outline" className="text-xs shrink-0 ml-4 text-muted-foreground">Not set</Badge>
                )}
              </div>
            </CardHeader>

            {activeTemplate === key && (
              <CardContent className="px-4 pb-4 border-t pt-4" onClick={(e) => e.stopPropagation()}>
                <form onSubmit={handleSaveTemplate} className="flex flex-col gap-3">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor={`subject-${key}`} className="text-xs">Subject</Label>
                    <Input id={`subject-${key}`} required value={editSubject} onChange={(e) => setEditSubject(e.target.value)} placeholder="e.g. Application Received – {{jobTitle}}" />
                    {variableChips("subject")}
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor={`body-${key}`} className="text-xs">Body (HTML)</Label>
                    <Textarea id={`body-${key}`} required value={editBody} onChange={(e) => setEditBody(e.target.value)} placeholder="<p>Hi {{candidateName}}, ...</p>" className="text-xs font-mono min-h-40 resize-y" />
                    {variableChips("body")}
                  </div>
                  {unknownVars.length > 0 && (
                    <p role="alert" className="text-xs text-destructive">
                      Unknown variable{unknownVars.length > 1 ? "s" : ""}:{" "}
                      {unknownVars.map((name) => `{{${name}}}`).join(", ")}. Use one
                      of the variables above.
                    </p>
                  )}
                  <div className="flex justify-between gap-2">
                    <Button type="button" variant="outline" onClick={() => setShowPreview(true)} disabled={!editBody}>
                      <EyeIcon className="size-4 mr-1" />
                      Preview
                    </Button>
                    <div className="flex gap-2">
                      <Button type="button" variant="ghost" onClick={() => setActiveTemplate(null)}>Cancel</Button>
                      <Button type="submit" disabled={isSavingTemplate}>
                        {isSavingTemplate && <CircleNotchIcon className="size-4 animate-spin mr-1" />}
                        Save Template
                      </Button>
                    </div>
                  </div>
                </form>

                <Dialog open={showPreview} onOpenChange={setShowPreview}>
                  <DialogContent className="max-w-2xl w-full">
                    <DialogHeader>
                      <DialogTitle className="text-sm font-medium">Preview: {interpolatePreview(editSubject || "(no subject)")}</DialogTitle>
                    </DialogHeader>
                    <div className="rounded-md border overflow-hidden bg-muted">
                      <iframe srcDoc={interpolatePreview(editBody)} title="Email preview" className="w-full min-h-[480px] border-0" sandbox="allow-same-origin" />
                    </div>
                    <p className="text-xs text-muted-foreground">Rendered with sample data: {Object.entries(SAMPLE_TEMPLATE_VARS).map(([k, v]) => `{{${k}}} = "${v}"`).join(" · ")}</p>
                  </DialogContent>
                </Dialog>
              </CardContent>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}