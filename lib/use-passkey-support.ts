"use client";

import { browserSupportsWebAuthn } from "@simplewebauthn/browser";
import { useSyncExternalStore } from "react";

const never = (): (() => void) => () => {};

/** Whether this browser can use passkeys. `onServer` is shown until it is known. */
export function usePasskeySupport(onServer: boolean): boolean {
  return useSyncExternalStore(never, browserSupportsWebAuthn, () => onServer);
}
