"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  HERO_IMAGE_ACCEPT,
  HERO_IMAGE_MAX_BYTES,
  heroImageSources,
} from "@/lib/hero-image";
import { ImageIcon } from "@phosphor-icons/react";
import { useRef, useState } from "react";

type Props = {
  tenant: {
    name: string;
    slug: string;
    primaryColor: string | null;
    logoUrl: string | null;
    heroHeadline: string;
    heroImageUrl: string | null;
  };
  flash: (msg: string, kind: "ok" | "err") => void;
};

/** Reads an image file as a data URL, so no separate storage is needed. */
function toDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read the file"));
    reader.readAsDataURL(file);
  });
}

/** The line the public board shows when the organisation writes its own. */
const DEFAULT_HEADLINE =
  "Explore open roles and find your next opportunity. Every application is reviewed thoughtfully.";

/**
 * Branding for the organisation: the name on the public job board, the accent
 * colour used across the app, and the logo and banner shown on the tenant's
 * pages.
 */
export default function BrandingSection({ tenant, flash }: Props) {
  const [name, setName] = useState(tenant.name);
  const [color, setColor] = useState(tenant.primaryColor ?? "#2563eb");
  const [logo, setLogo] = useState<string | null>(tenant.logoUrl);
  const [headline, setHeadline] = useState(tenant.heroHeadline);
  const [hero, setHero] = useState<string | null>(tenant.heroImageUrl);
  const [heroBusy, setHeroBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const heroRef = useRef<HTMLInputElement>(null);

  /** Nothing here saves itself, so say so while any field differs from the saved tenant. */
  const dirty =
    name !== tenant.name ||
    color !== (tenant.primaryColor ?? "#2563eb") ||
    logo !== tenant.logoUrl ||
    headline !== tenant.heroHeadline;

  async function pickFile(file: File | undefined) {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|gif|svg\+xml)$/.test(file.type)) {
      flash("Choose a PNG, JPEG, WebP, GIF or SVG", "err");
      return;
    }
    if (file.size > 500 * 1024) {
      flash("The logo must be under 500 KB", "err");
      return;
    }
    try {
      setLogo(await toDataUrl(file));
    } catch {
      flash("Could not read that file", "err");
    }
  }

  /** The image is saved as soon as it is uploaded, so it does not wait for "Save branding". */
  async function pickHero(file: File | undefined) {
    if (!file) return;
    if (!HERO_IMAGE_ACCEPT.split(",").includes(file.type)) {
      flash("Choose a PNG, JPEG, WebP, GIF or AVIF image", "err");
      return;
    }
    if (file.size > HERO_IMAGE_MAX_BYTES) {
      flash("The board image must be 10 MB or smaller", "err");
      return;
    }
    setHeroBusy(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/tenant/hero-image", { method: "POST", body: form });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        flash(body.error ?? "Could not upload the image", "err");
        return;
      }
      setHero(body.heroImageUrl);
      flash("Board image saved", "ok");
    } catch {
      flash("Could not upload the image", "err");
    } finally {
      setHeroBusy(false);
    }
  }

  async function removeHero() {
    setHeroBusy(true);
    try {
      const res = await fetch("/api/tenant/hero-image", { method: "DELETE" });
      if (!res.ok) {
        flash("Could not remove the image", "err");
        return;
      }
      setHero(null);
      flash("Board image removed", "ok");
    } catch {
      flash("Could not remove the image", "err");
    } finally {
      setHeroBusy(false);
    }
  }

  async function save() {
    setSaving(true);
    const res = await fetch("/api/tenant", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        primaryColor: color,
        logoDataUrl: logo,
        heroHeadline: headline,
      }),
    });
    setSaving(false);

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      flash(body.error ?? "Could not save branding", "err");
      return;
    }
    flash("Branding saved", "ok");
  }

  return (
    <div className="flex flex-col box gap-5 border border-border bg-card p-5 [--padding:1.25rem]">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="org-name">Organisation name</Label>
          <Input
            id="org-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
           
          />
          <p className="text-xs text-muted-foreground">
            Shown in the header and on your job board at /t/{tenant.slug}
          </p>
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="org-color">Accent colour</Label>
          <div className="flex items-center gap-2">
            <input
              id="org-color"
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="size-10 cursor-pointer rounded border border-border bg-transparent p-0.5"
              aria-label="Accent colour"
            />
            <Input
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="font-mono"
              aria-label="Accent colour hex value"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Used for buttons, links and highlights. Text colour is chosen to stay readable.
          </p>
        </div>
      </div>

      <div className="grid gap-1.5">
        <Label>Logo</Label>
        <div className="flex items-center gap-3">
          <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted">
            {logo ? (
              // A data URL, so next/image optimisation is skipped.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="Organisation logo" className="size-full object-contain" />
            ) : (
              <ImageIcon className="size-6 text-muted-foreground" weight="duotone" />
            )}
          </div>

          <div className="flex flex-col gap-1">
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
              className="hidden"
              onChange={(e) => pickFile(e.target.files?.[0])}
            />
            <div className="flex gap-2">
              <Button
                type="button"
               
                variant="outline"
                onClick={() => fileRef.current?.click()}
              >
                {logo ? "Replace" : "Upload"}
              </Button>
              {logo && (
                <Button type="button" variant="ghost" onClick={() => setLogo(null)}>
                  Remove
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              PNG, JPEG, WebP, GIF or SVG, max 500 KB.
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="board-headline">Job board headline</Label>
        <textarea
          id="board-headline"
          className="w-full min-h-[80px] rounded-md border bg-background px-3 py-2 text-sm resize-y"
          maxLength={400}
          value={headline}
          placeholder={DEFAULT_HEADLINE}
          onChange={(e) => setHeadline(e.target.value)}
        />
        <p className="text-xs text-muted-foreground">
          The sentence under your organisation name at /t/{tenant.slug}. Leave
          it empty for the default.
        </p>
      </div>

      <div className="grid gap-1.5">
        <Label>Job board image</Label>
        <div className="flex items-center gap-3">
          <div className="flex h-16 w-28 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted">
            {hero ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={heroImageSources(hero).src} alt="Job board banner" className="size-full object-cover" />
            ) : (
              <ImageIcon className="size-6 text-muted-foreground" weight="duotone" />
            )}
          </div>

          <div className="flex flex-col gap-1">
            <input
              ref={heroRef}
              type="file"
              accept={HERO_IMAGE_ACCEPT}
              className="hidden"
              onChange={(e) => {
                pickHero(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={heroBusy}
                onClick={() => heroRef.current?.click()}
              >
                {heroBusy ? "Uploading…" : hero ? "Replace" : "Upload"}
              </Button>
              {hero && (
                <Button type="button" variant="ghost" disabled={heroBusy} onClick={removeHero}>
                  Remove
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              A wide banner across the top of your job board. PNG, JPEG, WebP,
              GIF or AVIF, max 10 MB. It is saved in several sizes; the original
              is not kept.
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Button onClick={save} disabled={saving || name.trim().length < 2}>
          {saving ? "Saving…" : "Save branding"}
        </Button>
        <span aria-live="polite" className="text-xs text-muted-foreground">
          {saving ? "Saving…" : dirty ? "Unsaved changes" : "All changes saved"}
        </span>
      </div>
    </div>
  );
}