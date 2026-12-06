"use client";

import type { TenantOption } from "@/lib/tenant-shared";
import { ArrowsLeftRightIcon, CheckIcon } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

/**
 * Switches the organisation the signed-in user is working in.
 *
 * The choice is a cookie, so switching is a refresh rather than a re-login.
 * Only tenants the user actually belongs to are offered — the server checks
 * membership again when the cookie is set.
 *
 * Creating an organisation is deliberately not here: a new tenant comes into
 * existence through signup (app/signup), which also creates the account. A
 * switcher that could mint tenants would let any recruiter grant themselves
 * an admin role somewhere.
 *
 * The trigger is an icon because the header already names the active
 * organisation next to the logo; repeating it here would only cost space.
 */
export default function TenantSwitcher({
  tenants,
  activeTenantId,
}: {
  tenants: TenantOption[];
  activeTenantId: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const active = tenants.find((t) => t.id === activeTenantId) ?? tenants[0];

  // A switcher with one option is noise.
  useEffect(() => {
    if (!open) return;
    menuRef.current
      ?.querySelector<HTMLElement>('[aria-checked="true"]')
      ?.focus();
  }, [open]);

  // Nothing to switch between: the brand already shows the organisation.
  if (tenants.length < 2) return null;

  function close() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  async function choose(id: string) {
    await fetch("/api/tenant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tenantId: id }),
    });
    setOpen(false);
    startTransition(() => router.refresh());
  }

  return (
    <div
      className="relative"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.stopPropagation();
          close();
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        disabled={pending}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Organisation: ${active?.name ?? "none"}. Switch organisation`}
        title="Switch organisation"
        className="flex size-10 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
      >
        <ArrowsLeftRightIcon className="size-4" />
      </button>

      {open && (
        <>
          {/* Click-away, so the menu does not stay open across navigation. */}
          <div
            className="fixed inset-0 z-40"
            onClick={close}
            aria-hidden
          />
          <div
            ref={menuRef}
            role="menu"
            aria-label="Organisations"
            className="absolute right-0 top-full z-50 mt-1 min-w-56 overflow-hidden rounded-lg border border-border bg-popover py-1 text-popover-foreground shadow-md"
          >
            {tenants.map((t) => {
              const checked = t.id === activeTenantId;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={checked}
                  onClick={() => choose(t.id)}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                >
                  <CheckIcon
                    className={`size-3.5 shrink-0 ${checked ? "text-primary" : "opacity-0"}`}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1 truncate">{t.name}</span>
                  <span className="shrink-0 text-sm text-muted-foreground">
                    {t.role}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
