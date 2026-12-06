"use client";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CircleNotchIcon } from "@phosphor-icons/react";
import Link from "next/link";
import PageHeader from "@/components/layout/page-header";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export type TenantRow = {
  id: string;
  name: string;
  slug: string;
  multiplier: number | null;
  capUsd: number | null;
  effectiveMultiplier: number;
  effectiveCapUsd: number;
  calls: number;
  tokens: number;
  costUsd: number;
  billedUsd: number;
};

type Initial = {
  keyStored: boolean;
  keyFromEnv: boolean;
  aiProvider: string;
  model: string;
  defaultMultiplier: string;
  defaultCapUsd: string;
};

const usd = (n: number) => `$${n.toFixed(n >= 10 ? 2 : 4)}`;

async function send(url: string, body: unknown): Promise<string | null> {
  const res = await fetch(url, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (res.ok) return null;
  const data = await res.json().catch(() => ({}));
  return typeof data.error === "string" ? data.error : "Request failed";
}

export default function PlatformPanel({ initial, tenants }: { initial: Initial; tenants: TenantRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState(initial.model);
  const [defMult, setDefMult] = useState(initial.defaultMultiplier || "5");
  const [defCap, setDefCap] = useState(initial.defaultCapUsd || "10");

  function run(fn: () => Promise<string | null>, done: string) {
    startTransition(async () => {
      const err = await fn();
      setMsg(err ? { kind: "err", text: err } : { kind: "ok", text: done });
      if (!err) router.refresh();
    });
  }

  const keyState = initial.keyStored
    ? "Stored in the database"
    : initial.keyFromEnv
      ? "From the OPENROUTER_API_KEY environment variable"
      : "Not set";

  return (
    <div className="min-h-[89vh] bg-background">
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-4 py-6 md:px-8 md:py-8">
        <PageHeader
          title="Platform: AI & pricing"
          description={
            <>
              Your OpenRouter key and pay-as-you-go pricing. Each organisation pays what the model costs
              you times a multiplier, up to a monthly cap.{" "}
              <Link href="/admin" className="underline">Back to settings</Link>
            </>
          }
        />

        {initial.aiProvider !== "openrouter" && (
          <Alert>
            <AlertDescription>
              <code className="measured">AI_PROVIDER</code> is <code className="measured">{initial.aiProvider}</code>, so
              evaluations do not call OpenRouter and nothing is billed. Set <code className="measured">AI_PROVIDER=openrouter</code>{" "}
              and restart to switch on metering.
            </AlertDescription>
          </Alert>
        )}
        {msg && (
          <Alert variant={msg.kind === "err" ? "destructive" : undefined} className={msg.kind === "ok" ? "border-ok/30 bg-ok-soft" : undefined}>
            <AlertDescription className={msg.kind === "ok" ? "text-ok" : undefined}>{msg.text}</AlertDescription>
          </Alert>
        )}

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">OpenRouter</CardTitle>
            <CardDescription className="text-xs">
              Key status: <strong>{keyState}</strong>. A saved key is encrypted and cannot be read back, only replaced or removed.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <form
              className="flex flex-wrap items-end gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (!apiKey.trim()) return;
                run(async () => {
                  const err = await send("/api/admin/platform", { apiKey: apiKey.trim() });
                  if (!err) setApiKey("");
                  return err;
                }, "Key saved");
              }}
            >
              <div className="flex flex-col gap-1.5 grow max-w-md">
                <Label htmlFor="or-key" className="text-xs">API key</Label>
                <Input id="or-key" type="password" autoComplete="off" placeholder="sk-or-v1-…" value={apiKey} onChange={(e) => setApiKey(e.target.value)} />
              </div>
              <Button type="submit" disabled={pending || !apiKey.trim()}>Save key</Button>
              {initial.keyStored && (
                <Button type="button" variant="outline" disabled={pending} onClick={() => run(() => send("/api/admin/platform", { apiKey: "" }), "Key removed")}>
                  Remove key
                </Button>
              )}
            </form>

            <form
              className="flex flex-wrap items-end gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                run(() => send("/api/admin/platform", { model }), "Model saved");
              }}
            >
              <div className="flex flex-col gap-1.5 grow max-w-md">
                <Label htmlFor="or-model" className="text-xs">Model (empty uses the environment default)</Label>
                <Input id="or-model" placeholder="openai/gpt-4o-mini" value={model} onChange={(e) => setModel(e.target.value)} />
              </div>
              <Button type="submit" variant="outline" disabled={pending}>Save model</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Defaults for every organisation</CardTitle>
            <CardDescription className="text-xs">
              Multiplier 5 means an organisation pays 5 times what OpenRouter charges you. The cap is the most an
              organisation can be billed per calendar month. Calls stop when it is reached and the application
              is left unscored.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              className="flex flex-wrap items-end gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                run(() => send("/api/admin/platform", { defaultMultiplier: Number(defMult), defaultCapUsd: Number(defCap) }), "Defaults saved");
              }}
            >
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="def-mult" className="text-xs">Multiplier (×)</Label>
                <Input id="def-mult" type="number" step="0.1" min={1} required value={defMult} onChange={(e) => setDefMult(e.target.value)} className="w-28" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="def-cap" className="text-xs">Monthly cap (USD billed)</Label>
                <Input id="def-cap" type="number" step="1" min={0} required value={defCap} onChange={(e) => setDefCap(e.target.value)} className="w-36" />
              </div>
              <Button type="submit" disabled={pending}>
                {pending && <CircleNotchIcon className="size-4 animate-spin mr-1" />}Save defaults
              </Button>
            </form>
          </CardContent>
        </Card>

        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold">Organisations — this month</h2>
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Organisation</TableHead>
                    <TableHead className="text-right">Calls</TableHead>
                    <TableHead className="text-right">Your cost</TableHead>
                    <TableHead className="text-right">Billed</TableHead>
                    <TableHead>Multiplier</TableHead>
                    <TableHead>Cap (USD)</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tenants.map((t) => (
                    <TenantLine key={t.id} t={t} run={run} pending={pending} />
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
}

function TenantLine({ t, run, pending }: { t: TenantRow; run: (fn: () => Promise<string | null>, done: string) => void; pending: boolean }) {
  // Empty input means "use the platform default".
  const [mult, setMult] = useState(t.multiplier === null ? "" : String(t.multiplier));
  const [cap, setCap] = useState(t.capUsd === null ? "" : String(t.capUsd));
  const atCap = t.billedUsd >= t.effectiveCapUsd;

  return (
    <TableRow>
      <TableCell>
        <div className="font-medium">{t.name}</div>
        <div className="tabular-nums text-xs text-muted-foreground">/t/{t.slug}</div>
      </TableCell>
      <TableCell className="text-right tabular-nums">{t.calls}</TableCell>
      <TableCell className="text-right tabular-nums">{usd(t.costUsd)}</TableCell>
      <TableCell className="text-right tabular-nums">
        {usd(t.billedUsd)} {atCap && <Badge variant="destructive" className="ml-1">capped</Badge>}
      </TableCell>
      <TableCell>
        <Input aria-label={`Multiplier for ${t.name}`} type="number" step="0.1" min={1} placeholder={`${t.effectiveMultiplier} (default)`} value={mult} onChange={(e) => setMult(e.target.value)} className="w-28" />
      </TableCell>
      <TableCell>
        <Input aria-label={`Cap for ${t.name}`} type="number" step="1" min={0} placeholder={`${t.effectiveCapUsd} (default)`} value={cap} onChange={(e) => setCap(e.target.value)} className="w-28" />
      </TableCell>
      <TableCell>
        <Button
          variant="outline"
          disabled={pending}
          onClick={() =>
            run(
              () =>
                send(`/api/admin/platform/tenants/${t.id}`, {
                  multiplier: mult.trim() === "" ? null : Number(mult),
                  capUsd: cap.trim() === "" ? null : Number(cap),
                }),
              `Saved ${t.name}`,
            )
          }
        >
          Save
        </Button>
      </TableCell>
    </TableRow>
  );
}
