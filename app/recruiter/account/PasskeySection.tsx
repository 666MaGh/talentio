"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePasskeySupport } from "@/lib/use-passkey-support";
import { startRegistration, WebAuthnError } from "@simplewebauthn/browser";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

type Passkey = {
  id: string;
  name: string;
  backedUp: boolean;
  createdAt: string;
  lastUsedAt: string | null;
};

/** The Signal API: tells the password manager which passkeys still work. */
type SignalCapable = {
  signalAllAcceptedCredentials?: (input: {
    rpId: string;
    userId: string;
    allAcceptedCredentialIds: string[];
  }) => Promise<void>;
};

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

/**
 * The list straight from the server, never from a cached page: a stale list
 * sent to the password manager would hide a passkey that still works.
 */
async function fetchAndSync(rpId: string | null, userHandle: string): Promise<Passkey[] | null> {
  const response = await fetch("/api/passkeys", { cache: "no-store" }).catch(() => null);
  if (!response?.ok) return null;
  const { passkeys } = (await response.json()) as { passkeys: Passkey[] };

  const api = (window as { PublicKeyCredential?: unknown }).PublicKeyCredential as SignalCapable | undefined;
  if (rpId && api?.signalAllAcceptedCredentials) {
    try {
      await api.signalAllAcceptedCredentials({
        rpId,
        userId: userHandle,
        allAcceptedCredentialIds: passkeys.map((p) => p.id),
      });
    } catch (error) {
      console.warn("Passkey sync was skipped", error);
    }
  }
  return passkeys;
}

export default function PasskeySection({
  rpId,
  userHandle,
}: {
  rpId: string | null;
  userHandle: string;
}): React.ReactElement {
  const [passkeys, setPasskeys] = useState<Passkey[] | null>(null);
  const supported = usePasskeySupport(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const show = useCallback((list: Passkey[] | null): void => {
    if (list) setPasskeys(list);
    else setError("Could not load your passkeys. Reload the page.");
  }, []);

  const load = useCallback(
    async (): Promise<void> => show(await fetchAndSync(rpId, userHandle)),
    [rpId, userHandle, show],
  );

  useEffect(() => {
    let gone = false;
    void fetchAndSync(rpId, userHandle).then((list) => {
      if (!gone) show(list);
    });
    return () => {
      gone = true;
    };
  }, [rpId, userHandle, show]);

  async function add(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError(null);
    try {
      const optionsResponse = await fetch("/api/passkeys/register/options", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: data.get("password") }),
      });
      const options = await optionsResponse.json();
      if (!optionsResponse.ok) throw new Error(options.error);

      const credential = await startRegistration({ optionsJSON: options });

      const saved = await fetch("/api/passkeys/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ response: credential, name: data.get("name") }),
      });
      if (!saved.ok) throw new Error((await saved.json()).error);

      form.reset();
      toast.success("Passkey added. You can now use it to sign in.");
      await load();
    } catch (caught) {
      // The person closed the browser's dialog: nothing to report.
      if (caught instanceof Error && ["NotAllowedError", "AbortError"].includes(caught.name)) return;
      if (caught instanceof WebAuthnError && caught.code === "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED") {
        setError("This device already has a passkey for your account.");
        return;
      }
      setError(caught instanceof Error && caught.message ? caught.message : "Could not add the passkey.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string): Promise<void> {
    const response = await fetch(`/api/passkeys/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!response.ok) {
      toast.error("Could not remove the passkey. Please try again.");
      return;
    }
    toast.success("Passkey removed.");
    await load();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Passkeys</CardTitle>
        <CardDescription>
          Sign in with your fingerprint, face or device PIN instead of your password. Your password keeps working. The passkey is saved in your device’s password manager (iCloud Keychain on Apple devices, Google Password Manager in Chrome) and syncs between your devices — no hardware key needed.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {passkeys === null ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : passkeys.length === 0 ? (
          <p className="text-sm text-muted-foreground">You have no passkeys yet.</p>
        ) : (
          <ul className="flex flex-col gap-2" data-testid="passkey-list">
            {passkeys.map((passkey) => (
              <li key={passkey.id} className="box-in flex flex-wrap items-center justify-between gap-2 border p-4">
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="flex items-center gap-2 font-medium">
                    <span className="truncate">{passkey.name}</span>
                    {passkey.backedUp && <Badge variant="secondary">Synced</Badge>}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    Added {day.format(new Date(passkey.createdAt))} ·{" "}
                    {passkey.lastUsedAt ? `Last used ${day.format(new Date(passkey.lastUsedAt))}` : "Never used"}
                  </span>
                </div>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline">Remove</Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Remove this passkey?</AlertDialogTitle>
                      <AlertDialogDescription>
                        You will no longer be able to sign in with “{passkey.name}”.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={() => void remove(passkey.id)}>Remove passkey</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </li>
            ))}
          </ul>
        )}

        {!rpId ? (
          <p className="text-sm text-muted-foreground">Passkeys are not available right now.</p>
        ) : !supported ? (
          <p className="text-sm text-muted-foreground">This browser does not support passkeys.</p>
        ) : (
          <form onSubmit={add} className="flex max-w-sm flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="passkey-name">Name (optional)</Label>
              <Input id="passkey-name" name="name" maxLength={60} placeholder="My laptop" />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="passkey-password">Your password</Label>
              <Input id="passkey-password" name="password" type="password" autoComplete="current-password" required />
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" disabled={busy} className="self-start">
              {busy ? "Waiting for your device…" : "Add passkey"}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
