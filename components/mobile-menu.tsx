"use client";

import { ListIcon, XIcon } from "@phosphor-icons/react";
import { signOut } from "next-auth/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type Props = {
  email?: string | null;
  role?: string | null;
  isSuperAdmin?: boolean;
};

/** One row: a link or a button, never a button nested inside a link. */
const row =
  "flex min-h-11 w-full items-center gap-2 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";

export default function MobileMenu({ email, role, isSuperAdmin }: Props) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  const close = () => setOpen(false);

  return (
    <div className="relative md:hidden" ref={menuRef}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => setOpen((prev) => !prev)}
        className="flex size-10 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        {open ? <XIcon className="size-5" /> : <ListIcon className="size-5" />}
      </button>

      {open && (
        <div
          id="mobile-menu"
          className="absolute right-0 top-12 z-50 w-60 rounded-lg border border-border bg-popover p-1.5 text-popover-foreground shadow-md"
        >
          <nav aria-label="Mobile" className="flex flex-col">
            <Link href="/" onClick={close} className={row}>
              Home
            </Link>

            {email && (
              <>
                <Link href="/dashboard" onClick={close} className={row}>
                  Dashboard
                </Link>
                <Link href="/recruiter" onClick={close} className={row}>
                  Listings
                </Link>
              </>
            )}

            {role === "ADMIN" && (
              <Link href="/admin" onClick={close} className={row}>
                Settings
              </Link>
            )}

            {isSuperAdmin && (
              <Link href="/admin/platform" onClick={close} className={row}>
                Platform
              </Link>
            )}

            <Link href="/demo" onClick={close} className={row}>
              Demo
            </Link>

            <div className="my-1 border-t border-border" />

            {email ? (
              <>
                <span className="truncate px-3 py-1.5 text-sm text-muted-foreground">
                  {email}
                </span>
                <button
                  type="button"
                  className={`${row} text-left`}
                  onClick={() => {
                    close();
                    signOut({ callbackUrl: "/" });
                  }}
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link href="/signup" onClick={close} className={row}>
                  Sign up
                </Link>
                <Link
                  href="/login"
                  onClick={close}
                  className="mt-1 flex min-h-11 w-full items-center justify-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/80"
                >
                  Log in
                </Link>
              </>
            )}
          </nav>
        </div>
      )}
    </div>
  );
}
